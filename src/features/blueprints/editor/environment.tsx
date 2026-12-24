import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Remove } from "@/components/package-editor/fields";
import type { Manifest } from "./package";

export type FormProps = {
    model: Manifest;
    disabledSections: Partial<Manifest>;
    change: (patch: Partial<Manifest>) => void;
};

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
