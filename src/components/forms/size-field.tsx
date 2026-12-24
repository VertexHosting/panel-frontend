import { useId, useState } from "react";
import { GB, MB, MIB } from "@/lib/sizes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

type SizeFieldProps = {
    label: string;
    storage: "mib" | "bytes";
    value?: number;
    name?: string;
    required?: boolean;
    placeholder?: string;
    onChange?: (value: number | undefined) => void;
};

type Edit = { text: string; bytes?: number; stored?: number };

export function SizeField({
    label,
    storage,
    value,
    name,
    required,
    placeholder,
    onChange,
}: SizeFieldProps) {
    const id = useId();
    const scale = storage === "mib" ? MIB : 1;
    const [unit, setUnit] = useState(
        value != null && value * scale < GB ? MB : GB,
    );
    const [edit, setEdit] = useState<Edit>();

    // Keep the original integer until the amount changes. Saving a rounded
    // display value can otherwise resize a disk or change a backup cap.
    const draft = onChange && edit?.stored !== value ? undefined : edit;
    const stored = draft ? draft.stored : value;
    const amount = value == null ? undefined : (value * scale) / unit;
    const display =
        draft?.text ??
        (amount == null ? "" : String(Number(amount.toFixed(2)) || amount));

    function changeAmount(text: string) {
        const size = text ? Math.round(Number(text) * unit) : undefined;
        if (size != null && !Number.isSafeInteger(size)) return;
        const next = size == null ? undefined : Math.ceil(size / scale);
        setEdit({ text, bytes: size, stored: next });
        onChange?.(next);
    }

    function changeUnit(next: number) {
        setUnit(next);
        if (draft?.bytes != null) {
            setEdit({ ...draft, text: String(draft.bytes / next) });
        }
    }

    return (
        <div className="size-field">
            <Label htmlFor={id}>{label}</Label>
            <div className="size-inputs">
                <Input
                    id={id}
                    type="number"
                    inputMode="decimal"
                    min={1 / unit}
                    step="any"
                    placeholder={placeholder}
                    required={required}
                    value={display}
                    onChange={(event) => changeAmount(event.target.value)}
                />
                <NativeSelect
                    aria-label={label + " unit"}
                    value={unit}
                    onChange={(event) => changeUnit(Number(event.target.value))}
                >
                    <option value={GB}>GB</option>
                    <option value={MB}>MB</option>
                </NativeSelect>
            </div>
            {name && <input type="hidden" name={name} value={stored ?? ""} />}
        </div>
    );
}
