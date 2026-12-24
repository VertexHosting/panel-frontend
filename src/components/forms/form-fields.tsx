"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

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

export function JsonDetails({ title, data }: { title: string; data: unknown }) {
    return (
        <details className="guest-json">
            <summary>{title}</summary>
            <pre>{JSON.stringify(data, null, 4)}</pre>
        </details>
    );
}
