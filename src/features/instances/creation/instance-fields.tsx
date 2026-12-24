"use client";

import { SizeField } from "@/components/forms/size-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Requirements } from "./blueprint";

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
