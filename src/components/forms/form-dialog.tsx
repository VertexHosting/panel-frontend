"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { LoaderCircle, type LucideIcon } from "lucide-react";
import { Dialog } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormDialog({
    title,
    icon,
    description,
    action,
    children,
    onClose,
    submit,
    onChange,
    wide = false,
    disabled = false,
    confirmation,
}: {
    title: string;
    icon?: LucideIcon;
    description?: string;
    action: string;
    children: ReactNode;
    onClose: () => void;
    submit: (data: FormData) => Promise<void | false>;
    onChange?: () => void;
    wide?: boolean;
    disabled?: boolean;
    confirmation?: string;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [typed, setTyped] = useState("");

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
            // A form can return false to stay open for a second step, like placement review.
            const closeAfterSubmit = await submit(form);
            if (closeAfterSubmit !== false) onClose();
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to submit the form.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <Dialog
            title={title}
            icon={icon}
            description={description}
            onClose={() => {
                if (!busy) onClose();
            }}
        >
            <form
                onChange={onChange}
                className={"guest-form" + (wide ? " guest-wide" : "")}
                onSubmit={handleSubmit}
            >
                <fieldset disabled={busy}>
                    {children}
                    {confirmation && (
                        <Label>
                            Type “{confirmation}” to confirm
                            <Input
                                autoComplete="off"
                                value={typed}
                                onChange={(e) => setTyped(e.target.value)}
                            />
                        </Label>
                    )}
                </fieldset>
                {error && <ErrorNotice message={error} />}
                <div className="dialog-actions">
                    <Button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={onClose}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        disabled={
                            disabled ||
                            busy ||
                            (!!confirmation && typed !== confirmation)
                        }
                    >
                        {busy && <LoaderCircle className="spin" />}
                        {action}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}
