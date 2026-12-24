"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { ChevronRight, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Dialog, Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import {
    formatRanges,
    isManagedBridge,
    ipCount,
    type NetworkItem,
    type Bridge,
    type IpPool,
    type PortPool,
} from "./network";
import type { NetworkResource } from "./network-input";
import {
    NetworkActions,
    NetworkEditor,
    resources,
    type Target,
} from "./network-actions";

type Selection = { kind: NetworkResource; name: string };

function facts(item: NetworkItem): [string, string][] {
    if ("owned" in item) {
        const network = item.network;
        const settings = network?.addressing;
        const rows: [string, string][] = [
            ["State", item.state],
            ["Type", network?.type ?? "—"],
            ["Ownership", item.owned ? "vNode" : "External"],
            ["Description", network?.description || "—"],
        ];
        for (const n of ["6", "4"] as const) {
            const gateway = settings?.[`ipv${n}`];
            if (!settings || !gateway || gateway === "none") {
                rows.push(["IPv" + n, gateway === "none" ? "Off" : "—"]);
                continue;
            }
            const dhcp = settings[`dhcp${n}_enabled`];
            rows.push(
                ["IPv" + n, gateway],
                ["NAT", settings[`nat${n}`] === "true" ? "On" : "Off"],
                [
                    "DHCP",
                    dhcp === "false"
                        ? "Off"
                        : settings[`dhcp${n}`] || "Automatic",
                ],
            );
        }
        rows.push(
            ["DNS mode", settings?.dns_mode ?? "Default"],
            ["Domain", settings?.dns_domain ?? "Default"],
            ["DNS servers", settings?.dns_nameservers ?? "Default"],
        );
        return rows;
    }
    const rows: [string, string][] = [
        ["Bridge", item.network],
        ["Assigned", String(item.assigned)],
    ];
    if ("addresses" in item) {
        rows.push(
            ["Access", item.public ? "Public" : "Private"],
            ["Addresses", formatRanges(item.addresses) || "—"],
            ["Available", ipCount(item.available)],
        );
    } else {
        rows.push(
            ["Protocol", item.protocol.toUpperCase()],
            ["Listen address", item.listen_address],
            ["Public address", item.public_address ?? item.listen_address],
            ["Port ranges", formatRanges(item.ports) || "—"],
            ["Available", String(item.available_count)],
            ["Free ranges", formatRanges(item.available) || "None"],
        );
    }
    rows.push(["Reserved", formatRanges(item.reserved) || "None"]);
    return rows;
}

export function NetworkInspector({
    selection,
    base,
    bridges,
    refresh,
    close,
}: Target & { selection: Selection; close: () => void }) {
    const { access } = useAuth();
    const [mode, setMode] = useState<"inspect" | "edit" | "delete">("inspect");
    const { kind, name } = selection;
    const path = base + "/" + kind + "/" + encodeURIComponent(name);
    const {
        data: item,
        loading,
        error,
        refresh: retry,
    } = useApiData<NetworkItem>(path);
    const resource = resources[kind];
    const managed =
        item &&
        item.name === name &&
        (!("owned" in item) || (item.owned && item.state === "applied"));
    const assigned = item && "assigned" in item && item.assigned > 0;
    const editable =
        managed &&
        (!assigned || kind === "port-pools") &&
        hasPermission(access, resource.update);
    const removable =
        managed && !assigned && hasPermission(access, resource.remove);
    if (mode === "edit" && editable && item) {
        return (
            <NetworkEditor
                base={base}
                bridges={bridges}
                refresh={refresh}
                kind={kind}
                item={item}
                close={close}
            />
        );
    }
    if (mode === "delete" && removable) {
        return (
            <Confirm
                title={"Delete " + name + "?"}
                confirmation={name}
                action="Delete"
                description={
                    "This permanently removes the " +
                    resource.title.toLowerCase() +
                    " from the vNode. The node will reject removal if it has dependencies."
                }
                onClose={close}
                onConfirm={async () => {
                    try {
                        await api(path, "DELETE");
                        toast.success(resource.title + " deleted.");
                    } finally {
                        refresh();
                    }
                }}
            />
        );
    }
    let restriction;
    if (item && "owned" in item && !managed) {
        restriction = "Only active, vNode-managed bridges can be changed.";
    } else if (assigned) {
        restriction =
            kind === "port-pools"
                ? "Release all assignments before deleting this pool or changing its bridge, listen address or protocol."
                : "Release assignments before editing or deleting this pool.";
    }
    return (
        <Dialog title={name} onClose={close}>
            {loading && <Skeleton />}
            {error && <ErrorNotice message={error} retry={retry} />}
            {item && (
                <>
                    <dl className="network-facts">
                        {facts(item).map(([label, value], index) => (
                            <div key={index}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {restriction && <p className="muted">{restriction}</p>}
                    <div className="dialog-actions">
                        {removable && (
                            <Button
                                className="danger"
                                onClick={() => setMode("delete")}
                            >
                                <Trash2 />
                                Delete
                            </Button>
                        )}
                        <Button className="secondary" onClick={close}>
                            Close
                        </Button>
                        {editable && (
                            <Button onClick={() => setMode("edit")}>
                                <Pencil />
                                Edit
                            </Button>
                        )}
                    </div>
                </>
            )}
        </Dialog>
    );
}

export function NodeNetworks({
    base,
    networks,
    ips,
    ports,
    refresh,
}: {
    base: string;
    networks: Bridge[] | null;
    ips: IpPool[] | null;
    ports: PortPool[] | null;
    refresh: () => void;
}) {
    const [selection, setSelection] = useState<Selection | null>(null);
    const bridges = networks?.filter(isManagedBridge) ?? [];
    const link = (kind: NetworkResource, name: string) => (
        <Button
            variant="ghost"
            className="network-link"
            onClick={() => setSelection({ kind, name })}
        >
            {name}
            <ChevronRight />
        </Button>
    );
    return (
        <>
            <section>
                <div className="network-heading">
                    <h3>Networks</h3>
                    <NetworkActions
                        base={base}
                        bridges={bridges}
                        refresh={refresh}
                    />
                </div>
                {networks &&
                    (!networks.length ? (
                        <p className="muted">No networks reported.</p>
                    ) : (
                        <div className="telemetry-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>IPv6 gateway</th>
                                        <th>IPv4 gateway</th>
                                        <th>Type</th>
                                        <th>State</th>
                                        <th>Ownership</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {networks.map((b) => (
                                        <tr key={b.name}>
                                            <th>{link("networks", b.name)}</th>
                                            <td>
                                                {b.network?.addressing?.ipv6 ??
                                                    "—"}
                                            </td>
                                            <td>
                                                {b.network?.addressing?.ipv4 ??
                                                    "—"}
                                            </td>
                                            <td>{b.network?.type ?? "—"}</td>
                                            <td>{b.state}</td>
                                            <td>
                                                {b.owned ? "vNode" : "External"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ))}
            </section>
            {ips && (
                <section>
                    <h3>IP pools</h3>
                    {!ips.length ? (
                        <p className="muted">No address pools configured.</p>
                    ) : (
                        <div className="telemetry-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Pool</th>
                                        <th>Network</th>
                                        <th>Family</th>
                                        <th>Access</th>
                                        <th>Assigned</th>
                                        <th>Available</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ips.map((p) => (
                                        <tr key={p.name}>
                                            <th>{link("ip-pools", p.name)}</th>
                                            <td>{p.network}</td>
                                            <td>
                                                {!p.addresses?.length
                                                    ? "—"
                                                    : p.addresses[0].first.includes(
                                                            ":",
                                                        )
                                                      ? "IPv6"
                                                      : "IPv4"}
                                            </td>
                                            <td>
                                                {p.public
                                                    ? "Public"
                                                    : "Private"}
                                            </td>
                                            <td>{p.assigned}</td>
                                            <td>{ipCount(p.available)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
            {ports && (
                <section>
                    <h3>Port pools</h3>
                    {!ports.length ? (
                        <p className="muted">No port pools configured.</p>
                    ) : (
                        <div className="telemetry-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Pool</th>
                                        <th>Network</th>
                                        <th>Listen address</th>
                                        <th>Protocol</th>
                                        <th>Assigned</th>
                                        <th>Available</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ports.map((p) => (
                                        <tr key={p.name}>
                                            <th>
                                                {link("port-pools", p.name)}
                                            </th>
                                            <td>{p.network}</td>
                                            <td>
                                                {p.listen_address}
                                                {p.public_address && (
                                                    <div>
                                                        <small>
                                                            Public ·{" "}
                                                            {p.public_address}
                                                        </small>
                                                    </div>
                                                )}
                                            </td>
                                            <td>{p.protocol.toUpperCase()}</td>
                                            <td>{p.assigned}</td>
                                            <td>{p.available_count}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
            <AnimatePresence>
                {selection && (
                    <NetworkInspector
                        key={selection.kind + "/" + selection.name}
                        selection={selection}
                        base={base}
                        bridges={bridges}
                        refresh={refresh}
                        close={() => setSelection(null)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
