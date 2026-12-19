"use client";
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { type GuestContext, field, optional } from "@/lib/instances";
import {
    isManagedBridge,
    type Bridge,
    type IpPool,
    type PortPool,
    useTelemetry,
} from "@/lib/node-telemetry";
import {
    publicAddress,
    v6,
    type GuestNetwork,
    type Assignment,
} from "@/lib/allocations";
import {
    CreationAllocations,
    Suggestions,
    selectedPorts,
    type Listener,
} from "./creation-allocations";
import {
    AllocationRow,
    PickAllocation,
    RenameAllocation,
    ReleaseAllocation,
} from "./allocations";
import { Confirm, Skeleton, ErrorNotice } from "../common";
import { Button } from "../ui/button";
import { NativeSelect } from "../ui/native-select";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { Form, JsonDetails, Text } from "./forms";

const families = ["ipv6", "ipv4"] as const;
function interfaceBody(data: FormData) {
    if (!field(data, "network"))
        throw new Error("Choose a bridge or use automatic networking.");
    for (const family of families)
        if (optional(data, family + "_address") && !optional(data, family))
            throw new Error("Choose a pool for each requested address.");
    const address = (family: string) =>
        optional(data, family)
            ? {
                  pool: field(data, family),
                  address: optional(data, family + "_address"),
              }
            : undefined;
    return {
        name: field(data, "interfaceName"),
        network: field(data, "network"),
        ipv6: address("ipv6"),
        ipv4: address("ipv4"),
    };
}
function useInterfaceOptions(node: string | null) {
    const networks = useData<Bridge[]>(node && node + "/networks");
    const pools = useData<IpPool[]>(node && node + "/ip-pools");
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
        (p) =>
            p.name === p.network &&
            !p.public &&
            p.addresses.some((r) => !v6(r.first)),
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

function InterfaceFields({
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
            (p) =>
                p.network === network &&
                p.addresses.some((a) => v6(a.first) === (family === "ipv6")),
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
                        {bridges.map((n) => (
                            <option key={n.name}>{n.name}</option>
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
                                {available.map((p) => (
                                    <option key={p.name}>{p.name}</option>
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

function ForwardFields({
    node,
    interfaces,
}: {
    node: string;
    interfaces: Assignment[];
}) {
    const pools = useData<PortPool[]>(node + "/port-pools");
    const [nic, setNic] = useState(interfaces[0]?.name ?? "");
    const current = interfaces.find((n) => n.name === nic);
    const available = (pools.data ?? [])
        .filter(
            (p) =>
                p.network === current?.network &&
                p.available_count &&
                current.addresses.some(
                    (a) => v6(a.address) === v6(p.listen_address),
                ),
        )
        .sort(
            (a, b) =>
                Number(v6(b.listen_address)) - Number(v6(a.listen_address)),
        );
    const [pool, setPool] = useState<string>();
    const selected = pool ?? available[0]?.name ?? "";
    const source = available.find((p) => p.name === selected);
    return (
        <>
            <Text name="name" label="Name" placeholder="http" required />
            {pools.error && <ErrorNotice message={pools.error} />}
            <Label>
                Interface
                <NativeSelect
                    name="interface"
                    value={nic}
                    onChange={(e) => {
                        setNic(e.target.value);
                        setPool(undefined);
                    }}
                    required
                >
                    {interfaces.map((n) => (
                        <option key={n.name}>{n.name}</option>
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
                    {available.map((p) => (
                        <option key={p.name} value={p.name}>
                            {p.name} · {publicAddress(p)} ·{" "}
                            {p.protocol.toUpperCase()}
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
                <NativeSelect key={selected + nic} name="target_address">
                    <option value="">Automatic</option>
                    {current?.addresses
                        .filter(
                            (a) =>
                                v6(a.address) ===
                                !!source?.listen_address.includes(":"),
                        )
                        .map((a) => (
                            <option key={a.address}>{a.address}</option>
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

export function Networking({ base, can, row, advanced }: GuestContext) {
    const path = base + "/networking";
    const result = useTelemetry<GuestNetwork>(path, 30000, true);
    const [add, setAdd] = useState("");
    const [remove, setRemove] = useState<string>();
    const [rename, setRename] = useState<Assignment>();
    const [release, setRelease] = useState<Assignment>();
    const node = "/vnodes/" + row.admin?.vnode_id;
    const options = useInterfaceOptions(add === "interfaces" ? node : null);
    const data = result.data;
    const manage = row.admin && can(90) && can(80);
    if (!data)
        return result.error ? (
            <ErrorNotice message={result.error} retry={result.refresh} />
        ) : (
            <Skeleton />
        );
    const guest = { id: row.id, name: row.name, networking: data };
    return (
        <>
            {result.error && (
                <ErrorNotice message={result.error} retry={result.refresh} />
            )}
            {data.creation_error && (
                <ErrorNotice message={data.creation_error} />
            )}
            <section className="guest-card guest-allocations">
                <div className="guest-bar">
                    <h2>Allocations</h2>
                    {manage && can(136) && (
                        <div className="guest-tools">
                            <Button
                                className="secondary"
                                disabled={
                                    !data.interfaces.length || !!result.error
                                }
                                onClick={() => setAdd("ports")}
                            >
                                Forward manually
                            </Button>
                            <Button
                                disabled={
                                    !data.interfaces.length || !!result.error
                                }
                                onClick={() => setAdd("allocation")}
                            >
                                Assign allocation
                            </Button>
                        </div>
                    )}
                </div>
                {!data.ports.length && (
                    <p className="muted">No public ports assigned</p>
                )}
                {data.ports.map((item) => (
                    <AllocationRow
                        key={item.name}
                        item={item}
                        admin={!!row.admin}
                        actions={
                            manage && can(136) && !result.error
                                ? { rename: setRename, release: setRelease }
                                : undefined
                        }
                    />
                ))}
            </section>
            <section className="guest-card">
                <div className="guest-bar">
                    <h2>Interfaces</h2>
                    {manage && can(135) && (
                        <Button
                            disabled={!!result.error}
                            className="secondary"
                            onClick={() => setAdd("interfaces")}
                        >
                            Attach interface
                        </Button>
                    )}
                </div>
                {!data.interfaces.length && (
                    <p className="muted">No managed interfaces</p>
                )}
                {data.interfaces.map((item) => (
                    <div className="guest-bar" key={item.name}>
                        <div>
                            <strong>{item.display_name ?? item.name}</strong> ·{" "}
                            {item.state}
                            <small>{item.network}</small>
                            {item.addresses
                                .slice()
                                .sort(
                                    (a, b) =>
                                        Number(v6(b.address)) -
                                        Number(v6(a.address)),
                                )
                                .map((a) => (
                                    <code key={a.address}>
                                        {a.address} · {a.pool}
                                    </code>
                                ))}
                        </div>
                        {manage && can(135) && (
                            <Button
                                className="secondary"
                                disabled={!!result.error}
                                onClick={() => setRemove(item.name)}
                            >
                                Detach
                            </Button>
                        )}
                    </div>
                ))}
            </section>
            {advanced && !!data.incus_devices && (
                <JsonDetails
                    title="Incus network devices"
                    data={data.incus_devices}
                />
            )}
            <AnimatePresence>
                {rename && (
                    <RenameAllocation
                        claim={{ guest, assignment: rename }}
                        close={() => setRename(undefined)}
                        refresh={result.refresh}
                    />
                )}
                {release && (
                    <ReleaseAllocation
                        claim={{ guest, assignment: release }}
                        close={() => setRelease(undefined)}
                        refresh={result.refresh}
                    />
                )}
                {add === "allocation" && (
                    <PickAllocation
                        base={node}
                        guest={guest}
                        close={() => setAdd("")}
                        refresh={result.refresh}
                    />
                )}
                {(add === "interfaces" || add === "ports") && (
                    <Form
                        title={
                            add === "interfaces"
                                ? "Attach interface"
                                : "Forward port"
                        }
                        action="Save"
                        disabled={
                            add === "interfaces" &&
                            (options.loading || !options.bridges.length)
                        }
                        onClose={() => setAdd("")}
                        submit={async (form) => {
                            const body =
                                add === "interfaces"
                                    ? interfaceBody(form)
                                    : {
                                          name: field(form, "name"),
                                          interface: field(form, "interface"),
                                          pool: optional(form, "pool"),
                                          protocol: optional(form, "protocol"),
                                          guest_port: Number(
                                              form.get("guest_port"),
                                          ),
                                          public_port:
                                              Number(form.get("public_port")) ||
                                              undefined,
                                          target_address: optional(
                                              form,
                                              "target_address",
                                          ),
                                          count: Number(form.get("count")) || 1,
                                      };
                            await api(path + "/" + add, "POST", body);
                            void result.refresh();
                        }}
                    >
                        {add === "interfaces" ? (
                            options.loading ? (
                                <Skeleton />
                            ) : (
                                <>
                                    {options.error && (
                                        <ErrorNotice message={options.error} />
                                    )}
                                    <InterfaceFields
                                        options={options}
                                        name={"eth" + data.interfaces.length}
                                    />
                                </>
                            )
                        ) : (
                            <ForwardFields
                                node={node}
                                interfaces={data.interfaces}
                            />
                        )}
                    </Form>
                )}
                {remove && (
                    <Confirm
                        title={"Remove " + remove + "?"}
                        action="Remove"
                        description="This releases its allocation and may disconnect clients."
                        confirmation={remove}
                        onClose={() => setRemove(undefined)}
                        onConfirm={async () => {
                            await api(
                                path +
                                    "/interfaces/" +
                                    encodeURIComponent(remove),
                                "DELETE",
                            );
                            void result.refresh();
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
