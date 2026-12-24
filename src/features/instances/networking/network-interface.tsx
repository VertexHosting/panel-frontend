import { useState } from "react";
import { useApiData } from "@/lib/use-api-data";
import { field, optional } from "@/lib/form-data";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { Text } from "@/components/forms/form-fields";
import {
    isManagedBridge,
    type Bridge,
    type IpPool,
} from "@/features/vnodes/networking/network";
import { v6 } from "@/features/allocations/allocations";
import {
    CreationAllocations,
    type Listener,
} from "@/features/instances/creation/creation-allocations";

const families = ["ipv6", "ipv4"] as const;

export function interfaceBody(data: FormData) {
    const network = field(data, "network");
    if (!network)
        throw new Error("Choose a bridge or use automatic networking.");

    function reservation(family: "ipv4" | "ipv6") {
        const pool = optional(data, family);
        const address = optional(data, family + "_address");
        if (address && !pool)
            throw new Error("Choose a pool for each requested address.");
        if (!pool) return undefined;
        return { pool, address };
    }

    return {
        name: field(data, "interfaceName"),
        network,
        ipv6: reservation("ipv6"),
        ipv4: reservation("ipv4"),
    };
}

export function useInterfaceOptions(node: string | null) {
    const networks = useApiData<Bridge[]>(node && node + "/networks");
    const pools = useApiData<IpPool[]>(node && node + "/ip-pools");
    const bridges = networks.data?.filter(isManagedBridge) ?? [];
    const available = (pools.data ?? []).filter(
        (pool) =>
            Number(pool.available) > 0 &&
            bridges.some((bridge) => bridge.name === pool.network),
    );
    const ipv6 = available.find((pool) =>
        pool.addresses.some((range) => v6(range.first)),
    );
    return {
        bridges,
        pools: available,
        preferred: ipv6?.network,
        loading: !!node && (networks.loading || pools.loading),
        error: networks.error || pools.error,
    };
}

export function InterfaceFields({
    options,
    name,
    allocations,
}: {
    allocations?: { node: string; listeners: Listener[] };
    options: ReturnType<typeof useInterfaceOptions>;
    name: string;
}) {
    const [selected, setSelected] = useState("");
    const [reserved, setReserved] = useState<Record<string, boolean>>({});
    const { bridges, pools, preferred } = options;
    const network = selected || preferred || bridges[0]?.name || "";
    const familyPools = (family: string) =>
        pools.filter(
            (pool) =>
                pool.network === network &&
                pool.addresses.some(
                    (range) => v6(range.first) === (family === "ipv6"),
                ),
        );
    if (!network)
        return <small>No managed bridges are available on this vNode.</small>;
    return (
        <>
            <div className="guest-grid">
                <Text
                    name="interfaceName"
                    label="Interface"
                    value={name}
                    required
                />
                <Label>
                    Bridge
                    <NativeSelect
                        name="network"
                        required
                        value={network}
                        onChange={(e) => {
                            setSelected(e.target.value);
                            setReserved({});
                        }}
                    >
                        <option value="">Select a bridge</option>
                        {bridges.map((bridge) => (
                            <option key={bridge.name}>{bridge.name}</option>
                        ))}
                    </NativeSelect>
                </Label>
            </div>
            {families.map((family) => {
                const available = familyPools(family);
                return (
                    <div key={network + family} className="guest-grid">
                        <Label>
                            {family === "ipv6" ? "IPv6" : "IPv4"} pool
                            <NativeSelect
                                name={family}
                                onChange={(e) =>
                                    setReserved({
                                        ...reserved,
                                        [family]: !!e.target.value,
                                    })
                                }
                                defaultValue={available[0]?.name ?? ""}
                            >
                                <option value="">No reservation</option>
                                {available.map((pool) => (
                                    <option key={pool.name}>{pool.name}</option>
                                ))}
                            </NativeSelect>
                        </Label>
                        <Text
                            name={family + "_address"}
                            label="Requested address"
                            placeholder="Auto-assign"
                        />
                    </div>
                );
            })}
            {allocations && (
                <CreationAllocations
                    {...allocations}
                    network={network}
                    ipv6={reserved.ipv6 ?? familyPools("ipv6").length > 0}
                    ipv4={reserved.ipv4 ?? familyPools("ipv4").length > 0}
                />
            )}
        </>
    );
}
