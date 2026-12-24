"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { LoaderCircle, Eye, EyeOff } from "lucide-react";
import { Confirm } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Field = {
    name: string;
    label: string;
    type?: "email" | "current-password" | "new-password";
    placeholder?: string;
};
type Values = Record<string, string>;
type Confirmation = {
    title: string;
    description: string;
    action?: string;
    tone?: "primary" | "danger";
};
type Props = {
    action: string;
    pending?: string;
    fields: Field[];
    initial?: Values;
    hint?: string;
    danger?: boolean;
    requireChanges?: boolean;
    confirm?: (values: Values) => Confirmation;
    submit: (values: Values) => Promise<string | void | { checkEmail: string }>;
};

export function AccountForm({
    action,
    pending = "Saving…",
    fields,
    initial = {},
    hint,
    danger,
    requireChanges,
    confirm,
    submit,
}: Props) {
    const [values, setValues] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [visible, setVisible] = useState<Record<string, boolean>>({});
    const [confirmation, setConfirmation] = useState<Confirmation>();
    const [feedback, setFeedback] = useState<{
        kind: "success" | "error" | "email";
        message: string;
    }>();

    const unchanged =
        requireChanges &&
        fields.every(
            ({ name }) => (values[name] ?? "") === (initial[name] ?? ""),
        );

    async function save() {
        setBusy(true);
        setFeedback(undefined);
        try {
            // Profile fields can be hidden by permissions. Send only the fields on this form.
            const body: Values = {};
            for (const { name } of fields) body[name] = values[name] ?? "";
            const result = await submit(body);
            if (
                result &&
                typeof result === "object" &&
                "checkEmail" in result
            ) {
                setFeedback({ kind: "email", message: result.checkEmail });
            } else {
                setFeedback({
                    kind: "success",
                    message:
                        typeof result === "string" ? result : "Changes saved.",
                });
            }
            const retained: Values = {};
            for (const field of fields) {
                if (
                    !field.type?.endsWith("-password") &&
                    field.name !== "token"
                ) {
                    retained[field.name] = body[field.name];
                }
            }
            setValues(retained);
            setVisible({});
        } catch (error) {
            setFeedback({
                kind: "error",
                message:
                    error instanceof Error
                        ? error.message
                        : "Unable to save changes.",
            });
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    if (busy) return;
                    if (confirm) setConfirmation(confirm(values));
                    else void save();
                }}
            >
                {fields.map((field) => (
                    <AccountField
                        key={field.name}
                        visible={!!visible[field.name]}
                        toggle={() =>
                            setVisible((previous) => ({
                                ...previous,
                                [field.name]: !previous[field.name],
                            }))
                        }
                        field={field}
                        disabled={busy}
                        value={values[field.name] ?? ""}
                        onChange={(value) =>
                            setValues((previous) => ({
                                ...previous,
                                [field.name]: value,
                            }))
                        }
                    />
                ))}
                {hint && <p className="muted">{hint}</p>}
                {feedback && (
                    <p
                        className={
                            feedback.kind === "email"
                                ? "notice"
                                : "notice " + feedback.kind
                        }
                        role="status"
                    >
                        {feedback.kind === "email" ? (
                            <span>
                                <strong>New sign-in location</strong>
                                <br />
                                {feedback.message}
                            </span>
                        ) : (
                            feedback.message
                        )}
                    </p>
                )}
                <Button
                    className={danger ? "danger" : "primary"}
                    disabled={busy || unchanged}
                >
                    {busy && <LoaderCircle size={16} className="spinner" />}
                    {busy ? pending : action}
                </Button>
            </form>
            <AnimatePresence propagate>
                {confirmation && (
                    <Confirm
                        {...confirmation}
                        action={confirmation.action ?? action}
                        onClose={() => setConfirmation(undefined)}
                        onConfirm={save}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function AccountField({
    field,
    value,
    disabled,
    visible,
    toggle,
    onChange,
}: {
    visible: boolean;
    toggle: () => void;
    field: Field;
    value: string;
    disabled: boolean;
    onChange: (value: string) => void;
}) {
    const password =
        field.type === "current-password" || field.type === "new-password";
    let type = "text";
    if (password && !visible) type = "password";
    if (field.type === "email") type = "email";

    return (
        <Label>
            {field.label}
            <span className="field-control">
                <Input
                    name={field.name}
                    placeholder={
                        field.type === "email"
                            ? "alex@example.com"
                            : field.placeholder
                    }
                    aria-label={field.label}
                    disabled={disabled}
                    type={type}
                    required
                    value={value}
                    autoComplete={
                        field.type ??
                        (field.name === "username" ? "username" : "off")
                    }
                    minLength={field.type === "new-password" ? 15 : undefined}
                    onChange={(event) => onChange(event.target.value)}
                />
                {password && (
                    <Button
                        className="field-reveal"
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${visible ? "Hide" : "Show"} ${field.label.toLowerCase()}`}
                        aria-pressed={visible}
                        onClick={toggle}
                    >
                        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </Button>
                )}
            </span>
        </Label>
    );
}
