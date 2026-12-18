import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import { NativeSelect } from "../ui/native-select";
import type { Manifest } from "./package";

export type FormProps = {
    model: Manifest;
    disabledSections: Partial<Manifest>;
    change: (patch: Partial<Manifest>) => void;
};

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

export function rename<T>(
    items: Record<string, T>,
    current: string,
    next: string,
) {
    if (next !== current && Object.hasOwn(items, next)) {
        toast.error("That key is already in use.");
        return items;
    }
    return Object.fromEntries(
        Object.entries(items).map(([key, value]) => [
            key === current ? next : key,
            value,
        ]),
    );
}

export function uniqueKey(items: Record<string, unknown>, base: string) {
    let n = 1;
    while (Object.hasOwn(items, base + "_" + n)) n++;
    return base + "_" + n;
}

export function Environment({
    values = {},
    set,
}: {
    values?: Record<string, string>;
    set: (items: Record<string, string>) => void;
}) {
    return (
        <div className="pe-section">
            <div className="pe-bar">
                <h3>Environment</h3>
                <Button
                    className="secondary"
                    onClick={() =>
                        set({ ...values, [uniqueKey(values, "KEY")]: "" })
                    }
                >
                    <Plus />
                    Add value
                </Button>
            </div>
            {Object.entries(values).map(([key, value], i) => (
                <div className="pe-row" key={i}>
                    <Input
                        placeholder="KEY"
                        aria-label="Environment key"
                        autoComplete="off"
                        value={key}
                        onChange={(e) =>
                            set(rename(values, key, e.target.value))
                        }
                    />
                    <Input
                        placeholder="Value"
                        aria-label="Environment value"
                        autoComplete="off"
                        value={String(value)}
                        onChange={(e) =>
                            set({ ...values, [key]: e.target.value })
                        }
                    />
                    <Remove
                        label="Remove value"
                        run={() =>
                            set(
                                Object.fromEntries(
                                    Object.entries(values).filter(
                                        ([k]) => k !== key,
                                    ),
                                ),
                            )
                        }
                    />
                </div>
            ))}
            <small>
                Keep secrets out of shared packages. Use variables for values
                that change between instances.
            </small>
        </div>
    );
}
