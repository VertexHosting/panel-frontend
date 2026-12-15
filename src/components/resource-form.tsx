"use client";
import type { LucideIcon } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    NativeSelect,
    NativeSelectOption,
} from "@/components/ui/native-select";

import { Checkbox } from "./ui/checkbox";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Dialog, Confirm, ErrorNotice } from "./common";
export type Field = {
    key: string;
    label: string;
    type?: "password" | "textarea" | "number" | "checkbox" | "color";
    required?: boolean;
    options?: { value: string; label: string }[];
    hint?: string;
    placeholder?: string;
};
export function ResourceForm({
    title,
    icon,
    description,
    path,
    method = "POST",
    fields,
    initial = {},
    confirmation,
    onClose,
    onSaved,
}: {
    title: string;
    icon?: LucideIcon;
    description?: string;
    path: string;
    method?: string;
    fields: Field[];
    initial?: Record<string, unknown>;
    confirmation?: string;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [confirmationValue, setConfirmationValue] = useState("");
    const [values, setValues] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [discarding, setDiscarding] = useState(false);
    const dirty = fields.some(
        (field) =>
            String(values[field.key] ?? "") !==
            String(initial[field.key] ?? ""),
    );
    useEffect(() => {
        if (!dirty) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);
    function close() {
        if (busy) return;
        if (dirty) setDiscarding(true);
        else onClose();
    }

    return (
        <>
            <Dialog
                title={title}
                icon={icon}
                description={description}
                onClose={close}
            >
                <form
                    className={icon ? "resource-create" : undefined}
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (
                            busy ||
                            (confirmation && confirmationValue !== confirmation)
                        )
                            return;
                        setBusy(true);
                        setError("");
                        try {
                            const body = Object.fromEntries(
                                fields.map((field) => [
                                    field.key,
                                    field.type === "checkbox"
                                        ? Boolean(values[field.key])
                                        : field.type === "number"
                                          ? Number(values[field.key])
                                          : values[field.key] ||
                                            (field.required ? "" : null),
                                ]),
                            );
                            await api(path, method, body);
                            toast.success("Changes saved.");
                            onSaved();
                            onClose();
                        } catch (error) {
                            setError((error as Error).message);
                        } finally {
                            setBusy(false);
                        }
                    }}
                >
                    {fields.map((field) => (
                        <Label key={field.key}>
                            {field.label}
                            {icon &&
                                !field.required &&
                                field.type === "textarea" && (
                                    <span className="optional-label">
                                        Optional
                                    </span>
                                )}
                            {field.options ? (
                                <NativeSelect
                                    required={field.required}
                                    value={String(values[field.key] ?? "")}
                                    onChange={(event) =>
                                        setValues({
                                            ...values,
                                            [field.key]: event.target.value,
                                        })
                                    }
                                >
                                    <NativeSelectOption value="">
                                        {field.placeholder ?? "Choose…"}
                                    </NativeSelectOption>
                                    {field.options.map((option) => (
                                        <NativeSelectOption
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </NativeSelectOption>
                                    ))}
                                </NativeSelect>
                            ) : field.type === "textarea" ? (
                                <Textarea
                                    placeholder={field.placeholder}
                                    value={String(values[field.key] ?? "")}
                                    onChange={(event) =>
                                        setValues({
                                            ...values,
                                            [field.key]: event.target.value,
                                        })
                                    }
                                />
                            ) : field.type === "color" ? (
                                <div className="color-control">
                                    <Input
                                        type="color"
                                        aria-label={field.label}
                                        value={`#${String(values[field.key] || "1c2c90")}`}
                                        onChange={(event) => {
                                            const color = event.target.value
                                                .slice(1)
                                                .toUpperCase();
                                            if (
                                                !values[field.key] &&
                                                color === "1C2C90"
                                            )
                                                return;
                                            setValues({
                                                ...values,
                                                [field.key]: color,
                                            });
                                        }}
                                    />
                                    <span className="muted">
                                        {values[field.key]
                                            ? "Custom color"
                                            : "Default"}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="text-button"
                                        disabled={!values[field.key]}
                                        onClick={() =>
                                            setValues({
                                                ...values,
                                                [field.key]: "",
                                            })
                                        }
                                    >
                                        Reset
                                    </Button>
                                </div>
                            ) : field.type === "checkbox" ? (
                                <Checkbox
                                    checked={Boolean(values[field.key])}
                                    onCheckedChange={(checked) =>
                                        setValues({
                                            ...values,
                                            [field.key]: checked === true,
                                        })
                                    }
                                />
                            ) : (
                                <Input
                                    required={field.required}
                                    placeholder={field.placeholder}
                                    type={field.type ?? "text"}
                                    min={
                                        field.type === "number" ? 0 : undefined
                                    }
                                    autoComplete={
                                        field.type === "password"
                                            ? "new-password"
                                            : "off"
                                    }
                                    value={String(values[field.key] ?? "")}
                                    onChange={(event) =>
                                        setValues({
                                            ...values,
                                            [field.key]: event.target.value,
                                        })
                                    }
                                />
                            )}{" "}
                            {field.hint && (
                                <small className="muted">{field.hint}</small>
                            )}
                        </Label>
                    ))}
                    {confirmation && (
                        <div className="credential-confirmation">
                            <strong>This can disconnect your vNode</strong>
                            <p className="muted">
                                An incorrect API key or endpoint can interrupt
                                management access and require manual recovery.
                                Make sure the key is valid on the target vNode
                                before saving.
                            </p>
                            <Label>
                                Type “{confirmation}” to confirm
                                <Input
                                    required
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={confirmationValue}
                                    onChange={(event) =>
                                        setConfirmationValue(event.target.value)
                                    }
                                />
                            </Label>
                        </div>
                    )}
                    {error && <ErrorNotice message={error} />}
                    <div className="dialog-actions">
                        <Button
                            type="button"
                            className="secondary"
                            disabled={busy}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <Button
                            disabled={
                                busy ||
                                Boolean(
                                    confirmation &&
                                    confirmationValue !== confirmation,
                                ) ||
                                (method === "PATCH" &&
                                    fields.every(
                                        (field) =>
                                            String(values[field.key] ?? "") ===
                                            String(initial[field.key] ?? ""),
                                    ))
                            }
                        >
                            {busy
                                ? "Saving…"
                                : method === "POST" && path === "/vnodes"
                                  ? "Register vNode"
                                  : method === "POST" &&
                                      path === "/vnode-locations"
                                    ? "Create vNode location"
                                    : method === "POST" && path === "/roles"
                                      ? "Create role"
                                      : "Save changes"}
                        </Button>
                    </div>
                </form>
            </Dialog>
            <AnimatePresence propagate>
                {discarding && (
                    <Confirm
                        title="Discard your changes?"
                        description="Your unsaved edits will be lost."
                        action="Discard changes"
                        onClose={() => setDiscarding(false)}
                        onConfirm={async () => onClose()}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
