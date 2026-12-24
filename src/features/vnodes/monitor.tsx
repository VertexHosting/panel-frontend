"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw, Pause, Play, Download } from "lucide-react";
import { Tabs } from "radix-ui";
import { hasPermission, Permission } from "@/lib/permissions";
import { bytes } from "@/lib/sizes";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import {
    MotionTabList,
    NavigationIndicator,
} from "@/components/navigation/indicator";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/session";
import {
    type IpPool,
    type PortPool,
    type Bridge,
} from "@/features/vnodes/networking/network";
import { InstanceList } from "@/features/instances/instance-list";
import { ImportInstance } from "@/features/instances/creation/import-instance";
import { NodeAllocations } from "@/features/allocations/node-allocations";
import { allocationGuests } from "@/features/allocations/allocations";
import { NodeNetworks } from "@/features/vnodes/networking/networks";
import {
    duration,
    percent,
    sampleTime,
    type Health,
    type Report,
    type Guests,
} from "./telemetry";
import { NetworkMap } from "./networking/network-map";
import { Interfaces, SystemReport } from "./report";
import "./monitor.css";
import { HealthChecks } from "./health";

function GuestList({ data, node }: { data: Guests; node: string }) {
    const { access } = useAuth();
    const [query, setQuery] = useState("");
    const rows = Object.entries(data.instances).filter(([id, g]) =>
        [id, g.kind, g.status]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
    );
    return (
        <>
            <div className="node-filter">
                <Input
                    type="search"
                    aria-label="Filter instances"
                    placeholder="Filter by ID, type or state"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                />
                <small>Sampled {sampleTime(data.sampled_at_ms)}</small>
            </div>
            {!rows.length && (
                <p className="muted">
                    {query
                        ? "No matching instances."
                        : "No instances on this vNode."}
                </p>
            )}
            {rows.map(([id, g]) => (
                <details key={id} className="node-guest">
                    <summary>
                        <strong>{id}</strong> ·{" "}
                        {!g.kind && !g.status
                            ? "No Incus readings"
                            : [
                                  g.kind,
                                  g.status,
                                  "CPU " + percent(g.cpu_percent),
                              ]
                                  .filter(Boolean)
                                  .join(" · ")}
                    </summary>
                    {data.registrations?.[id] ? (
                        <Button className="secondary" asChild>
                            <Link
                                href={
                                    "/admin/instances/" + data.registrations[id]
                                }
                            >
                                Manage instance
                            </Link>
                        </Button>
                    ) : (
                        hasPermission(access, Permission.InstancesView) &&
                        hasPermission(access, Permission.InstancesImport) && (
                            <ImportInstance node={node} remote={id} />
                        )
                    )}
                    <dl className="node-facts">
                        {[
                            ["Uptime", duration(g.uptime_seconds)],
                            ["CPU limit", g.cpu_limit_cores ?? "—"],
                            [
                                "Memory",
                                bytes(g.memory_used_bytes) +
                                    " / " +
                                    bytes(g.memory_limit_bytes),
                            ],
                            [
                                "Root disk",
                                g.disk_used_bytes == null
                                    ? g.disk_limit_bytes == null
                                        ? "No measurement"
                                        : bytes(g.disk_limit_bytes) +
                                          " limit · Usage unknown"
                                    : bytes(g.disk_used_bytes) +
                                      " / " +
                                      bytes(g.disk_limit_bytes),
                            ],
                            ["Pool", g.disk_pool ?? "—"],
                        ].map(([label, value]) => (
                            <div key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {Object.entries(g.disk_io ?? {}).map(([device, io]) => (
                        <p className="muted" key={device}>
                            {device} · {bytes(io.read_bytes_total)} read ·{" "}
                            {bytes(io.written_bytes_total)} written
                        </p>
                    ))}
                    <Interfaces network={g.network} />
                </details>
            ))}
        </>
    );
}

function exportReport(id: string, report: Report) {
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(report, null, 4)], {
            type: "application/json",
        }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "vNode-" + id + "-" + Date.now() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function NodeMonitor({
    id,
    label,
    paused,
}: {
    id: string;
    label: string;
    paused: string | null;
}) {
    const { access } = useAuth();
    const indicatorId = useId();
    const report = hasPermission(access, Permission.VNodesReport);
    const canReadNetwork = hasPermission(access, Permission.VNodesNetworking);
    const canReadAllocations =
        canReadNetwork &&
        hasPermission(access, Permission.InstancesView) &&
        hasPermission(access, Permission.InstancesNetworking);
    const tabs = [
        {
            key: "host",
            label: report ? "System" : "Health",
            show: report || hasPermission(access, Permission.VNodesHealth),
        },
        {
            key: "guests",
            label: "Instances",
            show:
                hasPermission(access, Permission.VNodesGuestStats) ||
                hasPermission(access, Permission.InstancesView),
        },
        {
            key: "allocations",
            label: "Allocations",
            show: canReadAllocations,
        },
        { key: "network", label: "Networking", show: canReadNetwork },
        { key: "network-map", label: "Network map", show: canReadNetwork },
    ].filter((t) => t.show);

    const selected = useSearchParams().get("view");
    const tab = tabs.find((t) => t.key === selected)?.key ?? tabs[0]?.key;
    function selectTab(value: string) {
        const url = new URL(window.location.href);
        url.searchParams.set("view", value);
        window.history.replaceState(null, "", url);
    }
    const [live, setLive] = useState(true);
    const base = "/vnodes/" + id;
    const host = usePolledApiData<Report>(
        tab === "host" && report ? base + "/report" : null,
        5000,
        live,
    );
    const health = usePolledApiData<Health>(
        tab === "host" && !report ? base + "/health" : null,
        15000,
        live,
    );
    const guests = usePolledApiData<Guests>(
        tab === "guests" && hasPermission(access, Permission.VNodesGuestStats)
            ? base + "/instances/stats"
            : null,
        5000,
        live,
    );
    const map = tab === "network-map";
    const networking = tab === "network" || map;
    const allocations = tab === "allocations" || (map && canReadAllocations);
    const ips = usePolledApiData<IpPool[]>(
        networking ? base + "/ip-pools" : null,
        30000,
        live,
    );
    // Each allocation page makes vNode inspect up to 50 guests.
    const assignments = usePolledApiData(
        allocations ? base + "/allocations" : null,
        map ? 120000 : 60000,
        live,
        allocationGuests,
    );
    const ports = usePolledApiData<PortPool[]>(
        networking || allocations ? base + "/port-pools" : null,
        30000,
        live,
    );
    const networks = usePolledApiData<Bridge[]>(
        networking || allocations ? base + "/networks" : null,
        30000,
        live,
    );
    if (!tab) return null;
    const sources = networking
        ? [networks, ips, ports, ...(allocations ? [assignments] : [])]
        : allocations
          ? [assignments, ports, networks]
          : [tab === "guests" ? guests : report ? host : health];
    const busy = sources.some((value) => value.loading || value.refreshing);
    const reading = report ? host.data?.health : health.data;
    return (
        <Tabs.Root
            className="node-monitor"
            value={tab}
            onValueChange={selectTab}
        >
            <div className="node-toolbar">
                <MotionTabList
                    layoutScroll
                    className="sliding-tabs"
                    aria-label="Monitoring"
                >
                    {tabs.map((item) => (
                        <Tabs.Trigger key={item.key} value={item.key}>
                            {tab === item.key && (
                                <NavigationIndicator
                                    layoutId={indicatorId}
                                    className="tab-indicator"
                                />
                            )}
                            {item.label}
                        </Tabs.Trigger>
                    ))}
                </MotionTabList>
                <div>
                    {tab === "host" && report && host.data && (
                        <Button
                            className="secondary"
                            title="Download report"
                            aria-label="Download report"
                            onClick={() =>
                                host.data && exportReport(id, host.data)
                            }
                        >
                            <Download size={15} />
                        </Button>
                    )}
                    <Button
                        className="secondary"
                        onClick={() => {
                            if (!live && !busy)
                                sources.forEach(
                                    (source) => void source.refresh(),
                                );
                            setLive(!live);
                        }}
                    >
                        {live ? <Pause size={14} /> : <Play size={14} />}
                        {live ? "Pause" : "Resume"}
                    </Button>
                    <Button
                        className="secondary"
                        aria-label="Refresh now"
                        title="Refresh now"
                        disabled={busy}
                        onClick={() =>
                            sources.forEach((source) => void source.refresh())
                        }
                    >
                        <RefreshCw className={busy ? "spin" : ""} size={15} />
                    </Button>
                </div>
            </div>
            {!live && <p className="node-caution">Live updates paused</p>}
            {sources.map(
                (source, index) =>
                    source.error && (
                        <ErrorNotice
                            key={index}
                            message={
                                (networking
                                    ? [
                                          "Networks · ",
                                          "IP pools · ",
                                          "Port pools · ",
                                          "Allocations · ",
                                      ][index]
                                    : "") +
                                (source.data
                                    ? "Showing the last reading. "
                                    : "") +
                                source.error
                            }
                            retry={source.refresh}
                        />
                    ),
            )}
            {sources.every((value) => value.loading) && <Skeleton />}
            <Tabs.Content value="host">
                {reading && <HealthChecks health={reading} />}
                {report && host.data && <SystemReport report={host.data} />}
            </Tabs.Content>
            <Tabs.Content value="guests">
                {hasPermission(access, Permission.InstancesView) && (
                    <InstanceList admin node={id} paused={paused} />
                )}
                {guests.data && (
                    <section aria-labelledby="vnode-inventory">
                        <h3 id="vnode-inventory">vNode inventory</h3>
                        <GuestList node={id} data={guests.data} />
                    </section>
                )}
            </Tabs.Content>
            <Tabs.Content value="allocations">
                <NodeAllocations
                    base={base}
                    networks={networks.data}
                    pools={ports.data}
                    guests={assignments.data}
                    stale={!!(assignments.error || ports.error)}
                    refresh={() => {
                        void ports.refresh();
                        void assignments.refresh();
                    }}
                />
            </Tabs.Content>
            <Tabs.Content value="network">
                <NodeNetworks
                    base={base}
                    networks={networks.data}
                    ips={ips.data}
                    ports={ports.data}
                    refresh={() => {
                        void networks.refresh();
                        void ips.refresh();
                        void ports.refresh();
                    }}
                />
            </Tabs.Content>
            <Tabs.Content value="network-map">
                {map && (
                    <NetworkMap
                        node={label}
                        networks={networks.data}
                        ips={ips.data}
                        ports={ports.data}
                        guests={canReadAllocations ? assignments.data : null}
                        canReadAllocations={canReadAllocations}
                        loading={sources.some((source) => source.loading)}
                    />
                )}
            </Tabs.Content>
        </Tabs.Root>
    );
}
