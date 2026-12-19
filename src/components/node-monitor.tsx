"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { RefreshCw, Pause, Play, Download } from "lucide-react";
import { Tabs } from "radix-ui";
import { MotionTabList, NavigationIndicator } from "./navigation-indicator";
import { allowed, useAuth } from "@/lib/auth";
import {
    bytes,
    duration,
    percent,
    sampleTime,
    signedOffset,
    useTelemetry,
    type Health,
    type NodeSummary,
    type Report,
    type Guests,
    type IpPool,
    type PortPool,
    type Bridge,
} from "@/lib/node-telemetry";
import { ErrorNotice, Skeleton } from "./common";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { deploymentPause } from "@/lib/api";
import { InstanceList, ImportInstance } from "./instances/list";
import { NodeAllocations } from "./node-allocations";
import { allocationGuests } from "@/lib/allocations";
import { NodeNetworks } from "./node-networks";
import { Interfaces, SystemReport } from "./node-report";
import "./node-monitor.css";

const states = {
    online: "Online",
    offline: "Offline",
    unauthorized: "Key rejected",
    degraded: "Degraded",
    stale: "Stale",
};
const reasons: Record<string, string> = {
    dns: "DNS resolution failed",
    address: "Address blocked by endpoint policy",
    connection: "Connection or TLS failed",
    timeout: "Request timed out",
    unauthorized: "API key rejected",
    endpoint: "Check API path or proxy",
    unavailable: "Service unavailable",
    invalid_response: "Unexpected response",
};

export function NodeStatus({ node }: { node: NodeSummary }) {
    const { access } = useAuth();
    const { health, load_score, placement_score } = node;
    const status = health?.status;
    return (
        <span className="node-statuses">
            {allowed(access, 88) && load_score != null && (
                <span className="node-load-summary">
                    <span>
                        {placement_score == null ? "Raw load" : "Load"}{" "}
                        {placement_score ?? load_score}/100
                    </span>
                    {node.load_offset !== 0 && placement_score != null && (
                        <span>
                            Raw {load_score} · Offset{" "}
                            {signedOffset(node.load_offset)}
                        </span>
                    )}
                </span>
            )}
            {allowed(access, 87) && (
                <span
                    className="node-state"
                    data-status={status}
                    title={
                        health
                            ? "Checked " + sampleTime(health.checked_at)
                            : "Waiting for a health check"
                    }
                >
                    {status ? states[status] : "Pending"}
                </span>
            )}
            {deploymentPause(node) && (
                <span className="node-state" data-status="maintenance">
                    {deploymentPause(node)}
                </span>
            )}
        </span>
    );
}

function Checks({ health }: { health: Health }) {
    const response = (error: string | null, ms: number | null) =>
        error
            ? (reasons[error] ?? "Unavailable")
            : ms == null
              ? "—"
              : ms + " ms";
    return (
        <>
            <div className="node-checks">
                <div>
                    <span className="node-state" data-status={health.status}>
                        {states[health.status]}
                    </span>
                    <small>Checked {sampleTime(health.checked_at)}</small>
                </div>
                <div>
                    <small>HTTP ping</small>
                    <strong>
                        {response(health.ping_error, health.ping_ms)}
                    </strong>
                </div>
                <div>
                    <small>Authenticated API</small>
                    <strong>{response(health.api_error, health.api_ms)}</strong>
                </div>
                <div>
                    <small>Incus inventory</small>
                    <strong>
                        {health.api_error
                            ? "—"
                            : health.inventory_available
                              ? "Available"
                              : "Unavailable"}
                    </strong>
                </div>
                <div>
                    <small>Storage pool</small>
                    <strong>
                        {health.api_error
                            ? "—"
                            : health.storage_available
                              ? "Available"
                              : "Unavailable"}
                    </strong>
                </div>
            </div>
            {health.status === "stale" && (
                <p className="node-caution">
                    Sample time differs by over 90 seconds. Check the node clock
                    and sampling interval.
                </p>
            )}
            {health.status === "unauthorized" && (
                <p className="node-caution">
                    Check the API key in Connection and credentials.
                </p>
            )}
        </>
    );
}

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
                        allowed(access, 112) &&
                        allowed(access, 114) && (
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
    paused,
}: {
    id: string;
    paused: string | null;
}) {
    const { access } = useAuth();
    const indicatorId = useId();
    const report = allowed(access, 88);
    const tabs = [
        {
            key: "host",
            label: report ? "System" : "Health",
            show: report || allowed(access, 87),
        },
        {
            key: "guests",
            label: "Instances",
            show: allowed(access, 89) || allowed(access, 112),
        },
        {
            key: "allocations",
            label: "Allocations",
            show: [90, 112, 134].every((bit) => allowed(access, bit)),
        },
        { key: "network", label: "Networking", show: allowed(access, 90) },
    ].filter((t) => t.show);
    const [selected, setSelected] = useState("");
    const tab = tabs.find((t) => t.key === selected)?.key ?? tabs[0]?.key;
    const [live, setLive] = useState(true);
    const base = "/vnodes/" + id;
    const host = useTelemetry<Report>(
        tab === "host" && report ? base + "/report" : null,
        5000,
        live,
    );
    const health = useTelemetry<Health>(
        tab === "host" && !report ? base + "/health" : null,
        15000,
        live,
    );
    const guests = useTelemetry<Guests>(
        tab === "guests" && allowed(access, 89)
            ? base + "/instances/stats"
            : null,
        5000,
        live,
    );
    const ips = useTelemetry<IpPool[]>(
        tab === "network" ? base + "/ip-pools" : null,
        30000,
        live,
    );
    const allocations = tab === "allocations";
    const assignments = useTelemetry(
        allocations ? base + "/allocations" : null,
        60000,
        live,
        allocationGuests,
    );
    const ports = useTelemetry<PortPool[]>(
        tab === "network" || allocations ? base + "/port-pools" : null,
        30000,
        live,
    );
    const networks = useTelemetry<Bridge[]>(
        tab === "network" || allocations ? base + "/networks" : null,
        30000,
        live,
    );
    if (!tab) return null;
    const sources = allocations
        ? [assignments, ports, networks]
        : tab === "network"
          ? [networks, ips, ports]
          : [tab === "guests" ? guests : report ? host : health];
    const busy = sources.some((value) => value.loading || value.refreshing);
    const reading = report ? host.data?.health : health.data;
    return (
        <Tabs.Root
            className="node-monitor"
            value={tab}
            onValueChange={setSelected}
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
                                (tab === "network"
                                    ? [
                                          "Networks · ",
                                          "IP pools · ",
                                          "Port pools · ",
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
                {reading && <Checks health={reading} />}
                {report && host.data && <SystemReport report={host.data} />}
            </Tabs.Content>
            <Tabs.Content value="guests">
                {allowed(access, 112) && (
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
        </Tabs.Root>
    );
}
