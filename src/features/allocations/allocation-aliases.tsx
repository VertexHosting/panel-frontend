"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { Dialog } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { FormDialog } from "@/components/forms/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";

type Props = {
    base: string;
    addresses: string[];
    refresh: () => void;
    close: () => void;
};

export function AllocationAliases({ base, addresses, refresh, close }: Props) {
    const path = base + "/allocation-aliases";
    const {
        data,
        error,
        refresh: retry,
    } = useApiData<Record<string, string>>(path);
    const [selected, setSelected] = useState<string>();
    const options = [...new Set([...Object.keys(data ?? {}), ...addresses])];
    const current = selected ?? options[0] ?? "";

    if (!data)
        return (
            <Dialog title="IP aliases" onClose={close}>
                {error ? (
                    <ErrorNotice message={error} retry={retry} />
                ) : (
                    <Skeleton />
                )}
            </Dialog>
        );
    return (
        <FormDialog
            title="IP aliases"
            action="Save alias"
            onClose={close}
            submit={async (form) => {
                const listen_address = current || String(form.get("ip")).trim();
                const public_address = String(form.get("alias")).trim();
                if (!public_address && !data[listen_address])
                    throw new Error("Enter a public IP or hostname.");
                await api(path, "PUT", { listen_address, public_address });
                toast.success(
                    public_address ? "Public address saved" : "Alias removed",
                );
                refresh();
            }}
        >
            {options.length > 0 && (
                <Label>
                    Listen address
                    <NativeSelect
                        value={current}
                        onChange={(event) => setSelected(event.target.value)}
                    >
                        {options.map((ip) => (
                            <option key={ip} value={ip}>
                                {ip}
                                {data[ip] ? " → " + data[ip] : ""}
                            </option>
                        ))}
                        <option value="">Another address…</option>
                    </NativeSelect>
                </Label>
            )}
            {!current && (
                <Label>
                    vNode IP
                    <Input
                        name="ip"
                        autoComplete="off"
                        placeholder="10.0.0.3"
                        required
                    />
                </Label>
            )}
            <Label>
                Public IP or hostname
                <Input
                    name="alias"
                    key={current}
                    autoComplete="off"
                    maxLength={253}
                    placeholder="play.example.com"
                    defaultValue={data[current] ?? ""}
                />
                <small>
                    Customers see this address for every TCP and UDP port on
                    this IP. Port numbers and forwarding stay the same.
                </small>
                {data[current] && (
                    <small>Clear the field to remove the alias.</small>
                )}
            </Label>
        </FormDialog>
    );
}
