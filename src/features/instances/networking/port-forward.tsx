import { useState } from "react";
import { useApiData } from "@/lib/use-api-data";
import { field, optional } from "@/lib/form-data";
import { ErrorNotice } from "@/components/feedback";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/forms/form-fields";
import type { PortPool } from "@/features/vnodes/networking/network";
import {
    publicAddress,
    v6,
    type Assignment,
} from "@/features/allocations/allocations";

export function portForwardBody(form: FormData) {
    return {
        name: field(form, "name"),
        interface: field(form, "interface"),
        pool: optional(form, "pool"),
        protocol: optional(form, "protocol"),
        guest_port: Number(form.get("guest_port")),
        public_port: Number(form.get("public_port")) || undefined,
        target_address: optional(form, "target_address"),
        count: Number(form.get("count")) || 1,
    };
}

export function ForwardFields({
    node,
    interfaces,
}: {
    node: string;
    interfaces: Assignment[];
}) {
    const pools = useApiData<PortPool[]>(node + "/port-pools");
    const [interfaceName, setInterfaceName] = useState(
        interfaces[0]?.name ?? "",
    );
    const current = interfaces.find(
        (networkInterface) => networkInterface.name === interfaceName,
    );
    const available = (pools.data ?? [])
        .filter(
            (portPool) =>
                portPool.network === current?.network &&
                portPool.available_count &&
                current.addresses.some(
                    (entry) =>
                        v6(entry.address) === v6(portPool.listen_address),
                ),
        )
        .sort(
            (a, b) =>
                Number(v6(b.listen_address)) - Number(v6(a.listen_address)),
        );
    const [pool, setPool] = useState<string>();
    const selected = pool ?? available[0]?.name ?? "";
    const source = available.find((portPool) => portPool.name === selected);
    return (
        <>
            <Text name="name" label="Name" placeholder="http" required />
            {pools.error && <ErrorNotice message={pools.error} />}
            <Label>
                Interface
                <NativeSelect
                    name="interface"
                    value={interfaceName}
                    onChange={(e) => {
                        setInterfaceName(e.target.value);
                        setPool(undefined);
                    }}
                    required
                >
                    {interfaces.map((networkInterface) => (
                        <option key={networkInterface.name}>
                            {networkInterface.name}
                        </option>
                    ))}
                </NativeSelect>
            </Label>
            <Label>
                Public address
                <NativeSelect
                    name="pool"
                    value={selected}
                    onChange={(e) => setPool(e.target.value)}
                >
                    {available.map((portPool) => (
                        <option key={portPool.name} value={portPool.name}>
                            {portPool.name} · {publicAddress(portPool)} ·{" "}
                            {portPool.protocol.toUpperCase()}
                        </option>
                    ))}
                    <option value="">Direct · IPv4</option>
                </NativeSelect>
            </Label>
            {!source && (
                <Label>
                    Protocol
                    <NativeSelect name="protocol">
                        <option>tcp</option>
                        <option>udp</option>
                    </NativeSelect>
                </Label>
            )}
            <Label>
                Target
                <NativeSelect
                    key={selected + interfaceName}
                    name="target_address"
                >
                    <option value="">Automatic</option>
                    {current?.addresses
                        .filter(
                            (entry) =>
                                v6(entry.address) ===
                                !!source?.listen_address.includes(":"),
                        )
                        .map((entry) => (
                            <option key={entry.address}>{entry.address}</option>
                        ))}
                </NativeSelect>
            </Label>
            <div className="guest-grid">
                <Label>
                    Public port
                    <Input
                        type="number"
                        name="public_port"
                        required={!source}
                        min={1}
                        max={65535}
                        placeholder={source ? "Automatic" : ""}
                    />
                </Label>
                <Label>
                    Guest port
                    <Input
                        type="number"
                        name="guest_port"
                        required
                        min={1}
                        max={65535}
                    />
                </Label>
                {source && (
                    <Label>
                        Count
                        <Input
                            type="number"
                            name="count"
                            required
                            min={1}
                            max={256}
                            defaultValue={1}
                        />
                    </Label>
                )}
            </div>
        </>
    );
}
