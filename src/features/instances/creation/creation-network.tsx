import { useState } from "react";
import { field } from "@/lib/form-data";
import { ErrorNotice } from "@/components/feedback";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";
import { v6 } from "@/features/allocations/allocations";
import {
    interfaceBody,
    InterfaceFields,
    useInterfaceOptions,
} from "@/features/instances/networking/network-interface";
import {
    CreationAllocations,
    Suggestions,
    selectedPorts,
    type Listener,
} from "./creation-allocations";

export function creationNetwork(data: FormData) {
    switch (field(data, "networkMode")) {
        case "managed":
            return {
                interfaces: [interfaceBody(data)],
                ...selectedPorts(data),
            };
        case "automatic":
            return { automatic: true, ...selectedPorts(data) };
        case "none":
            return {};
        default:
            throw new Error("Wait for the vNode network options to load.");
    }
}

type CreationOptions = {
    byLocation?: boolean;
    node: string | null;
    managed: boolean;
    publish: boolean;
    listeners: Listener[];
};

export function CreationNetworking({
    byLocation = false,
    node,
    managed: allowManaged,
    publish,
    listeners,
}: CreationOptions) {
    const options = useInterfaceOptions(node);
    const [choice, setChoice] = useState<string>();
    const managed = allowManaged && options.bridges.length > 0;
    const automatic = options.pools.filter(
        (pool) =>
            pool.name === pool.network &&
            !pool.public &&
            pool.addresses.some((range) => !v6(range.first)),
    );
    const allocations = node && publish ? { node, listeners } : undefined;
    const mode =
        choice ?? (managed && options.preferred ? "managed" : "automatic");
    return (
        <>
            <Label>
                Networking
                <NativeSelect
                    name="networkMode"
                    required
                    value={options.loading ? "" : mode}
                    onChange={(e) => setChoice(e.target.value)}
                >
                    {options.loading && (
                        <option value="" disabled>
                            Checking networks…
                        </option>
                    )}
                    {managed && (
                        <option value="managed">
                            {options.preferred
                                ? "Managed interface · IPv6 preferred"
                                : "Managed interface"}
                        </option>
                    )}
                    <option value="automatic">
                        Automatic · vNode private IPv4
                    </option>
                    <option value="none">No network</option>
                </NativeSelect>
            </Label>
            {options.error && <ErrorNotice message={options.error} />}
            {!options.loading && mode === "managed" && (
                <InterfaceFields
                    options={options}
                    name="eth0"
                    allocations={allocations}
                />
            )}
            {byLocation && mode === "automatic" && publish && (
                <div className="allocation-suggestions">
                    <strong>Allocations</strong>
                    <Suggestions
                        key={JSON.stringify(listeners)}
                        listeners={listeners}
                        byLocation
                    />
                </div>
            )}
            {!options.loading && mode === "automatic" && allocations && (
                <CreationAllocations
                    {...allocations}
                    network={
                        automatic.length === 1
                            ? automatic[0].network
                            : undefined
                    }
                    ipv4
                    ipv6={false}
                />
            )}
        </>
    );
}
