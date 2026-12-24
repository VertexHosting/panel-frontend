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
import { Switch } from "@/components/ui/switch";
import "./resource-form.css";
import { memo, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Dialog, Confirm } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import { LoadOffset } from "@/features/vnodes/load-offset";

const TimeZoneOptions = memo(function TimeZoneOptions() {
    return (
        <datalist id="location-timezones">
            <option value="UTC" />
            {Intl.supportedValuesOf?.("timeZone")?.map((zone) => (
                <option key={zone} value={zone} />
            ))}
        </datalist>
    );
});

export type Field = {
    key: string;
    label: string;
    type?:
        | "password"
        | "textarea"
        | "number"
        | "checkbox"
        | "color"
        | "load-offset";
    required?: boolean;
    group?: string;
    min?: number;
    max?: number;
    step?: number | "any";
    maxLength?: number;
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
    const changed = (field: Field) =>
        String(values[field.key] ?? "") !== String(initial[field.key] ?? "");
    const dirty = fields.some(changed);
    const timeZone = fields.find((field) => field.key === "timezone");
    const [showTimeZones, setShowTimeZones] = useState(false);
    const groups = Array.from(
        new Set(fields.map((f) => f.group).filter(Boolean)),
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

    function renderField(field: Field) {
        if (field.type === "checkbox") {
            return (
                <Label key={field.key} className="resource-toggle">
                    <span>
                        {field.label}
                        {field.hint && (
                            <small className="muted">{field.hint}</small>
                        )}
                    </span>
                    <Switch
                        checked={Boolean(values[field.key])}
                        onCheckedChange={(checked) =>
                            setValues({ ...values, [field.key]: checked })
                        }
                    />
                </Label>
            );
        }
        return field.type === "load-offset" ? (
            <LoadOffset
                key={field.key}
                label={field.label}
                value={String(values[field.key] ?? 0)}
                onChange={(value) =>
                    setValues((prev) => ({
                        ...prev,
                        [field.key]: value,
                    }))
                }
            />
        ) : (
            <Label key={field.key}>
                {field.label}
                {icon && !field.required && field.type === "textarea" && (
                    <span className="optional-label">Optional</span>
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
                                if (!values[field.key] && color === "1C2C90")
                                    return;
                                setValues({
                                    ...values,
                                    [field.key]: color,
                                });
                            }}
                        />
                        <span className="muted">
                            {values[field.key] ? "Custom color" : "Default"}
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
                ) : (
                    <Input
                        required={field.required}
                        placeholder={field.placeholder}
                        type={field.type ?? "text"}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        maxLength={field.maxLength}
                        list={
                            field.key === "timezone"
                                ? "location-timezones"
                                : undefined
                        }
                        autoComplete={
                            field.type === "password" ? "new-password" : "off"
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
                {field.hint && <small className="muted">{field.hint}</small>}
            </Label>
        );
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
                    className={icon ? "resource-create" : "resource-edit"}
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
                                fields
                                    .filter(
                                        (field) =>
                                            method !== "PATCH" ||
                                            changed(field),
                                    )
                                    .map((field) => {
                                        const value = values[field.key];
                                        if (field.type === "checkbox")
                                            return [field.key, Boolean(value)];
                                        if (value == null || value === "")
                                            return [
                                                field.key,
                                                field.required ? "" : null,
                                            ];
                                        return [
                                            field.key,
                                            field.type === "number" ||
                                            field.type === "load-offset"
                                                ? Number(value)
                                                : value,
                                        ];
                                    }),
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
                    {fields.filter((f) => !f.group).map(renderField)}
                    {groups.map((group) => (
                        <details
                            className="resource-group"
                            key={group}
                            onToggle={(event) => {
                                if (
                                    group === timeZone?.group &&
                                    event.currentTarget.open
                                )
                                    setShowTimeZones(true);
                            }}
                        >
                            <summary>{group}</summary>
                            <div>
                                {fields
                                    .filter((f) => f.group === group)
                                    .map(renderField)}
                            </div>
                        </details>
                    ))}
                    {timeZone && (!timeZone.group || showTimeZones) && (
                        <TimeZoneOptions />
                    )}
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
                                (method === "PATCH" && !dirty)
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
