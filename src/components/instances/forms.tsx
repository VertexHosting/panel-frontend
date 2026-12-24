"use client";
import { useState, type ReactNode } from "react";
import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { Requirements } from "./blueprint";
import { SizeField } from "../size-field";
import { Dialog, ErrorNotice } from "../common";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Switch } from "../ui/switch";

export function Form({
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
                onSubmit={async (e) => {
                    e.preventDefault();
                    if (busy) return;
                    const data = new FormData(e.currentTarget);
                    setBusy(true);
                    setError("");
                    try {
                        if ((await submit(data)) !== false) onClose();
                    } catch (err) {
                        setError((err as Error).message);
                    } finally {
                        setBusy(false);
                    }
                }}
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
export function InstanceName({ value }: { value?: string }) {
    return (
        <Label>
            Display name
            <Input
                name="name"
                defaultValue={value}
                placeholder="api-01"
                autoComplete="off"
                spellCheck={false}
                required
                onChange={({ currentTarget: input }) => {
                    const length = Array.from(input.value.trim()).length;
                    input.setCustomValidity(
                        length < 1 || length > 100
                            ? "Enter a name with 1–100 characters."
                            : "",
                    );
                }}
            />
        </Label>
    );
}

export function Text({
    name,
    label,
    value,
    placeholder,
    required = false,
    multi = false,
}: {
    name: string;
    label: string;
    value?: string;
    placeholder?: string;
    required?: boolean;
    multi?: boolean;
}) {
    const Component = multi ? Textarea : Input;
    return (
        <Label>
            {label}
            <Component
                autoComplete="off"
                spellCheck={false}
                name={name}
                defaultValue={value}
                required={required}
                placeholder={placeholder}
            />
        </Label>
    );
}
export function Toggle({
    name,
    label,
    initial = false,
}: {
    name: string;
    label: string;
    initial?: boolean;
}) {
    return (
        <Label className="guest-toggle">
            {label}
            <Switch name={name} defaultChecked={initial} />
        </Label>
    );
}
export function Limits({
    create = false,
    requirements,
}: {
    create?: boolean;
    requirements?: Requirements | null;
}) {
    return (
        <div className="guest-grid instance-limits">
            <Label>
                CPUs
                <Input
                    name="cpu"
                    type="number"
                    min={1}
                    required={create}
                    defaultValue={
                        create ? (requirements?.vcpus ?? 2) : undefined
                    }
                    placeholder="Keep"
                />
            </Label>
            <SizeField
                label="RAM"
                name="memory_mib"
                storage="mib"
                required={create}
                value={create ? (requirements?.memory_mib ?? 2048) : undefined}
                placeholder="Keep"
            />
            <SizeField
                label="Disk"
                name="disk_mib"
                storage="mib"
                required={create}
                value={
                    create ? (requirements?.storage_mib ?? 10240) : undefined
                }
                placeholder="Keep"
            />
        </div>
    );
}
export function JsonDetails({ title, data }: { title: string; data: unknown }) {
    return (
        <details className="guest-json">
            <summary>{title}</summary>
            <pre>{JSON.stringify(data, null, 4)}</pre>
        </details>
    );
}
