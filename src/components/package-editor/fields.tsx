import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";

type FieldProps<T> = {
    label: string;
    value?: T;
    set: (value: T) => void;
    hint?: string;
};

export function Text({
    label,
    value,
    set,
    hint,
    multi = false,
}: FieldProps<string> & { multi?: boolean }) {
    const Field = multi ? Textarea : Input;
    return (
        <Label>
            {label}
            <Field
                autoComplete="off"
                spellCheck={false}
                placeholder={hint}
                value={value ?? ""}
                onChange={(event) => set(event.target.value)}
            />
        </Label>
    );
}

export function Integer({
    label,
    value,
    set,
    hint,
}: FieldProps<bigint | undefined>) {
    return (
        <Label>
            {label}
            <Input
                type="number"
                step={1}
                placeholder={hint}
                value={value?.toString() ?? ""}
                onChange={(e) => {
                    const raw = e.target.value;
                    if (!raw) set(undefined);
                    else if (/^-?\d+$/.test(raw)) set(BigInt(raw));
                }}
            />
        </Label>
    );
}

export function Choices({
    label,
    value,
    set,
    options,
}: FieldProps<string> & { options: string[][] }) {
    return (
        <Label>
            {label}
            <NativeSelect
                value={value ?? ""}
                onChange={(e) => set(e.target.value)}
            >
                {options.map(([key, title]) => (
                    <option key={key} value={key}>
                        {title}
                    </option>
                ))}
            </NativeSelect>
        </Label>
    );
}

export function Toggle({
    label,
    value,
    set,
    disabled,
}: FieldProps<boolean> & { disabled?: boolean }) {
    return (
        <Label className="pe-switch">
            {label}
            <Switch
                checked={!!value}
                onCheckedChange={set}
                disabled={disabled}
            />
        </Label>
    );
}

export function Remove({ label, run }: { label: string; run: () => void }) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={label}
            title={label}
            onClick={run}
        >
            <X />
        </Button>
    );
}
