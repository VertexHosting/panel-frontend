"use client";

import { useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { useApiData } from "@/lib/use-api-data";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { NativeSelect } from "@/components/ui/native-select";
import {
    publicAddress,
    endpoint,
    ipv6First,
    numbers,
    v6,
} from "@/features/allocations/allocations";
import type { PortPool } from "@/features/vnodes/networking/network";
import "@/features/allocations/allocations.css";

export type Listener = { name: string; port: number; protocol: string };
type Option = { pool: PortPool; port: number; key: string };
type Settings = {
    node: string;
    listeners: Listener[];
    network?: string;
    ipv6: boolean;
    ipv4: boolean;
};

// vNode exports port names as uppercase environment variables with underscores.
function identifier(name: string, used: Set<string>) {
    const stem =
        name
            .trim()
            .replace(/[^A-Za-z0-9_-]+/g, "-")
            .replace(/^[-_]+/, "")
            .slice(0, 43) || "port";
    const canonical = (s: string) => s.toUpperCase().replaceAll("-", "_");
    let id = stem;
    for (let n = 2; used.has(canonical(id)); n++) id = stem + "-" + n;
    used.add(canonical(id));
    return id;
}

export function selectedPorts(data: FormData) {
    const selected = data
        .getAll("allocation")
        .map((raw) => JSON.parse(String(raw)));
    if (!selected.length) return {};
    if (selected.length > 64) throw new Error("You can assign up to 64 ports.");
    const nic = String(data.get("interfaceName") ?? "eth0").trim();
    return { ports: selected.map((port) => ({ ...port, interface: nic })) };
}

export function CreationAllocations(props: Settings) {
    const { node, network, ipv6, ipv4, listeners } = props;
    const pools = useApiData<PortPool[]>(node + "/port-pools");
    const available = (pools.data ?? [])
        .filter(
            (pool) =>
                pool.network === network &&
                pool.available_count > 0 &&
                (v6(pool.listen_address) ? ipv6 : ipv4),
        )
        .sort(ipv6First);
    const options = available.flatMap((pool) =>
        [...numbers(pool.available)].map((port) => ({
            pool,
            port,
            key: pool.name + "/" + port,
        })),
    );
    return (
        <div className="allocation-suggestions">
            <div className="guest-bar">
                <strong>Allocations</strong>
                <Button
                    type="button"
                    className="icon-button"
                    disabled={pools.loading || pools.refreshing}
                    aria-label="Refresh free ports"
                    title="Refresh free ports"
                    onClick={() => void pools.refresh()}
                >
                    <RefreshCw
                        size={14}
                        className={pools.refreshing ? "spin" : ""}
                    />
                </Button>
            </div>
            {pools.error ? (
                <ErrorNotice message={pools.error} retry={pools.refresh} />
            ) : pools.loading || pools.refreshing ? (
                <small>Checking free ports…</small>
            ) : !options.length ? (
                <small>
                    No matching free ports. You can create this instance without
                    forwarding and assign ports later under vNode → Allocations.
                </small>
            ) : (
                <Suggestions
                    key={JSON.stringify([network, ipv4, ipv6, listeners])}
                    listeners={listeners}
                    options={options}
                />
            )}
        </div>
    );
}

export function Suggestions({
    listeners,
    options = [],
    byLocation = false,
}: {
    listeners: Listener[];
    options?: Option[];
    byLocation?: boolean;
}) {
    const [extra, setExtra] = useState<Listener[]>([]);
    const [selection, setSelection] = useState<Record<number, string>>({});
    const [confirmed, setConfirmed] = useState<Record<number, string>>({});
    const names = new Set<string>();
    const locked = new Set(
        Object.values(confirmed)
            .filter(Boolean)
            .map((raw) => {
                const { pool, public_port } = JSON.parse(raw);
                return pool + "/" + public_port;
            }),
    );
    const taken = new Set(Object.values(selection));
    const rows = [...listeners, ...extra].map((listener, i) => {
        const id = identifier(listener.name, names);
        const matching = options.filter(
            (o) => o.pool.protocol === listener.protocol,
        );
        const choices = matching.filter((o) => !taken.has(o.key));
        const chosen =
            matching.find((o) => o.key === selection[i]) ??
            choices.find(
                (o) => o.port === listener.port && v6(o.pool.listen_address),
            ) ??
            choices.find((o) => v6(o.pool.listen_address)) ??
            choices.find((o) => o.port === listener.port) ??
            choices[0] ??
            matching.find((o) => !locked.has(o.key));
        if (chosen) taken.add(chosen.key);
        return { listener, id, chosen };
    });
    function select(index: number, key: string) {
        const next = { ...selection };
        for (const [i, value] of Object.entries(next)) {
            if (value === key) delete next[Number(i)];
        }
        next[index] = key;
        setSelection(next);
        setConfirmed({ ...confirmed, [index]: "" });
    }
    function update(index: number, change: Partial<Listener> | null) {
        const updated = [...extra];
        const position = index - listeners.length;
        if (change) updated[position] = { ...updated[position], ...change };
        else updated.splice(position, 1);
        setExtra(updated);
        setConfirmed({ ...confirmed, [index]: "" });
        if (!change || change.protocol) {
            setSelection(
                Object.fromEntries(
                    Object.entries(selection).filter(
                        ([i]) => Number(i) < index,
                    ),
                ),
            );
            setConfirmed(
                Object.fromEntries(
                    Object.entries(confirmed).filter(
                        ([i]) => Number(i) < index,
                    ),
                ),
            );
        }
    }
    return (
        <>
            <small>
                {byLocation
                    ? "Choose which guest ports to publish. Review the public addresses before creating the instance."
                    : "Each port you assign forwards traffic to the guest port shown. You can also assign ports later."}
            </small>
            {rows.map(({ listener, id, chosen }, i) => {
                const custom = i >= listeners.length;
                const mapping =
                    (chosen || byLocation) &&
                    JSON.stringify({
                        name: id,
                        pool: chosen?.pool.name,
                        protocol: listener.protocol,
                        guest_port: listener.port,
                        public_port: chosen?.port,
                    });
                const checked = !!mapping && confirmed[i] === mapping;
                return (
                    <div className="allocation-suggestion" key={i}>
                        <div className="guest-bar">
                            <strong>
                                {custom
                                    ? "Custom port"
                                    : listener.name +
                                      " · " +
                                      listener.port +
                                      "/" +
                                      listener.protocol.toUpperCase()}
                            </strong>
                            {custom && (
                                <Button
                                    type="button"
                                    className="icon-button"
                                    aria-label="Remove port"
                                    onClick={() => update(i, null)}
                                >
                                    <Trash2 size={15} />
                                </Button>
                            )}
                        </div>
                        {custom && (
                            <div className="guest-grid">
                                <Label>
                                    Guest port
                                    <Input
                                        type="number"
                                        min={1}
                                        max={65535}
                                        value={listener.port || ""}
                                        onChange={(e) =>
                                            update(i, {
                                                port: Number(e.target.value),
                                            })
                                        }
                                        required
                                    />
                                </Label>
                                <Label>
                                    Protocol
                                    <NativeSelect
                                        value={listener.protocol}
                                        onChange={(e) =>
                                            update(i, {
                                                protocol: e.target.value,
                                            })
                                        }
                                    >
                                        <option value="tcp">TCP</option>
                                        <option value="udp">UDP</option>
                                    </NativeSelect>
                                </Label>
                            </div>
                        )}
                        {chosen || byLocation ? (
                            <>
                                {chosen && (
                                    <NativeSelect
                                        aria-label={"Public address for " + id}
                                        value={chosen.key}
                                        onChange={(event) =>
                                            select(i, event.target.value)
                                        }
                                    >
                                        {options
                                            .filter(
                                                (o) =>
                                                    o.pool.protocol ===
                                                    listener.protocol,
                                            )
                                            .map((o) => (
                                                <option
                                                    key={o.key}
                                                    value={o.key}
                                                    disabled={
                                                        o !== chosen &&
                                                        locked.has(o.key)
                                                    }
                                                >
                                                    {endpoint(
                                                        publicAddress(o.pool),
                                                        o.port,
                                                    )}{" "}
                                                    · {o.pool.name}
                                                </option>
                                            ))}
                                    </NativeSelect>
                                )}
                                <Label className="guest-toggle">
                                    Assign on creation
                                    <Switch
                                        checked={checked}
                                        disabled={!listener.port}
                                        onCheckedChange={(on) => {
                                            if (on && chosen)
                                                select(i, chosen.key);
                                            setConfirmed({
                                                ...confirmed,
                                                [i]:
                                                    on && mapping
                                                        ? mapping
                                                        : "",
                                            });
                                        }}
                                    />
                                </Label>
                                {checked && (
                                    <input
                                        type="hidden"
                                        name="allocation"
                                        value={mapping}
                                    />
                                )}
                            </>
                        ) : (
                            <small>
                                No free {listener.protocol.toUpperCase()}{" "}
                                allocation on this interface.
                            </small>
                        )}
                    </div>
                );
            })}
            {rows.length < 64 && (
                <Button
                    type="button"
                    className="secondary"
                    onClick={() =>
                        setExtra([
                            ...extra,
                            {
                                name: "port-" + (rows.length + 1),
                                protocol: options[0]?.pool.protocol ?? "tcp",
                                port: 0,
                            },
                        ])
                    }
                >
                    Add port
                </Button>
            )}
        </>
    );
}
