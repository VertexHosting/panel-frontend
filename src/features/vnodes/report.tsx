"use client";

import { Activity, Cpu, Gauge, HardDrive, MemoryStick } from "lucide-react";
import { bytes } from "@/lib/sizes";
import {
    duration,
    percent,
    usage,
    sampleTime,
    signedOffset,
    type Host,
    type Point,
    type Report,
    type Traffic,
} from "./telemetry";
import { NodeLoadInfo } from "./load-info";

export function Interfaces({
    network,
}: {
    network: Record<string, Traffic> | null;
}) {
    if (!network)
        return <p className="muted">Interface readings unavailable.</p>;
    if (!Object.keys(network).length)
        return <p className="muted">No interfaces reported.</p>;
    return (
        <div className="telemetry-table">
            <table>
                <thead>
                    <tr>
                        <th>Interface</th>
                        <th>Receive</th>
                        <th>Send</th>
                        <th>Received</th>
                        <th>Sent</th>
                    </tr>
                </thead>
                <tbody>
                    {Object.entries(network).map(([name, traffic]) => (
                        <tr key={name}>
                            <th>{name}</th>
                            <td>
                                {traffic.received_bytes_per_second == null
                                    ? "—"
                                    : bytes(traffic.received_bytes_per_second) +
                                      "/s"}
                            </td>
                            <td>
                                {traffic.transmitted_bytes_per_second == null
                                    ? "—"
                                    : bytes(
                                          traffic.transmitted_bytes_per_second,
                                      ) + "/s"}
                            </td>
                            <td>{bytes(traffic.received_bytes_total)}</td>
                            <td>{bytes(traffic.transmitted_bytes_total)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Trend({
    history,
    metric,
    loadOffset = 0,
}: {
    history: Point[];
    loadOffset?: number;
    metric:
        "load_score" | "cpu" | "memory" | "pool_disk_bytes" | "pool_used_bytes";
}) {
    const start = Date.parse(history[0]?.checked_at);
    const span = Date.parse(history.at(-1)?.checked_at ?? "") - start;
    if (!span || history.filter((point) => point[metric] != null).length < 2)
        return <small>Waiting for more samples</small>;
    const disk = metric === "pool_disk_bytes" || metric === "pool_used_bytes";
    const peak = disk
        ? Math.max(0, ...history.map((point) => point[metric] ?? 0))
        : 100;
    const scale = Math.max(1, peak);
    const label = disk
        ? (metric === "pool_used_bytes" ? "Pool usage" : "Guest disk usage") +
          ", peak " +
          bytes(peak)
        : metric === "load_score"
          ? loadOffset
              ? "vNode load with the current offset, scale 0 to 100"
              : "Raw vNode load over recent checks, scale 0 to 100"
          : metric + " usage over recent checks, scale 0 to 100 percent";
    let previous = 0;
    const points = history
        .map((point) => {
            const reading = point[metric];
            const time = Date.parse(point.checked_at);
            if (reading == null) {
                previous = 0;
                return "";
            }
            const value =
                metric === "load_score" ? reading + loadOffset : reading;
            const move = !previous || time - previous > 90000;
            previous = time;
            return (
                (move ? "M" : "L") +
                ((time - start) / span) * 240 +
                " " +
                (48 - Math.min(1, Math.max(0, value / scale)) * 46)
            );
        })
        .join(" ");
    return (
        <svg
            className="node-trend"
            role="img"
            aria-label={label}
            viewBox="0 0 240 50"
            preserveAspectRatio="none"
        >
            <path
                d="M0 25H240 M0 49H240"
                stroke="currentColor"
                opacity=".14"
                strokeDasharray="3 4"
            />
            <path
                d={points}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

function Headroom({ host }: { host: Host }) {
    const { instances, provisioning } = host;
    if (!instances)
        return (
            <p className="muted">
                Instance inventory unavailable. Check Incus and the vNode
                database.
            </p>
        );
    return (
        <>
            <p className="muted">
                {instances.running} running · {instances.total} total ·{" "}
                {instances.unknown} unknown
            </p>
            <div className="telemetry-table">
                <table>
                    <thead>
                        <tr>
                            <th>Resource</th>
                            <th>Load</th>
                            <th>Guest use</th>
                            <th>Measured</th>
                            <th>Allocated</th>
                            <th>Unbounded or unknown</th>
                            <th>Estimated free</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(["cpu", "memory", "disk"] as const).map((key) => {
                            const resource =
                                key === "cpu"
                                    ? "cpu_cores"
                                    : key === "disk"
                                      ? "disk_bytes"
                                      : "memory_bytes";
                            const format = (n: number | null) =>
                                key === "cpu"
                                    ? n == null
                                        ? "—"
                                        : n.toLocaleString(undefined, {
                                              maximumFractionDigits: 2,
                                          }) + " cores"
                                    : bytes(n);
                            return (
                                <tr key={key}>
                                    <th>
                                        {
                                            {
                                                cpu: "CPU",
                                                memory: "Memory",
                                                disk: "Disk",
                                            }[key]
                                        }
                                    </th>
                                    <td>
                                        {host.load ? host.load[key] + "%" : "—"}
                                    </td>
                                    <td>{format(instances.usage[resource])}</td>
                                    <td>
                                        {instances.measured[key]} /{" "}
                                        {instances.total}
                                    </td>
                                    <td>
                                        {format(instances.allocated[resource])}
                                    </td>
                                    <td>{instances.missing_limits[key]}</td>
                                    <td>
                                        {format(
                                            provisioning?.[resource] ?? null,
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {host.load && (
                <p className="muted">
                    Load uses the higher of resource usage and allocated limits,
                    including stopped instances. CPU usage is smoothed over a
                    minute. The busiest resource counts for 70% of the score and
                    the average of all three counts for 30%.
                </p>
            )}
            {provisioning && !provisioning.limits_complete && (
                <p className="node-caution">
                    Some guests have missing limits. Available capacity may be
                    lower than shown.
                </p>
            )}
        </>
    );
}

function CheckHistory({ history }: { history: Point[] }) {
    if (!history.length) return null;
    const healthy = history.filter((point) => point.status === "online").length;
    const latestSample = history
        .slice()
        .reverse()
        .find((point) => point.sampled_at_ms != null);
    return (
        <details className="node-history">
            <summary>
                <span className="node-caption">
                    <Activity size={14} />
                    {healthy} of {history.length} checks healthy
                    {history.at(-1)?.sampled_at_ms == null &&
                        latestSample?.sampled_at_ms != null && (
                            <>
                                {" "}
                                · Last host sample{" "}
                                {sampleTime(latestSample.sampled_at_ms)}
                            </>
                        )}
                </span>
            </summary>
            <div className="telemetry-table">
                <table>
                    <thead>
                        <tr>
                            <th>Checked</th>
                            <th>Status</th>
                            <th>Raw load</th>
                            <th>CPU</th>
                            <th>Memory</th>
                            <th>Pool used</th>
                            <th>Guest disks</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history
                            .slice()
                            .reverse()
                            .map((point) => (
                                <tr key={point.checked_at}>
                                    <th>{sampleTime(point.checked_at)}</th>
                                    <td>
                                        <span
                                            className="node-state"
                                            data-status={point.status}
                                        >
                                            {point.status}
                                        </span>
                                    </td>
                                    <td>{point.load_score ?? "—"}</td>
                                    <td>{percent(point.cpu)}</td>
                                    <td>{percent(point.memory)}</td>
                                    <td>
                                        {bytes(point.pool_used_bytes ?? null)}
                                    </td>
                                    <td>
                                        {bytes(point.pool_disk_bytes)}
                                        {point.pool_disk_bytes != null &&
                                            point.pool_disk_partial &&
                                            " · Partial"}
                                    </td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}

function poolReading({ instances, storage }: Host) {
    if (storage.pool_used_bytes != null) {
        const measured = storage.pool_sampled_at_ms;
        return {
            value: bytes(storage.pool_used_bytes),
            detail:
                measured == null
                    ? "Pool usage"
                    : "Pool usage · " + new Date(measured).toLocaleTimeString(),
            note: null,
        };
    }

    const used = instances?.total === 0 ? 0 : instances?.usage.disk_bytes;
    if (instances && used != null) {
        const measured = instances.measured.disk;
        const detail =
            instances.total === 0
                ? "No instances"
                : measured < instances.total
                  ? `Partial · ${measured} of ${instances.total} measured`
                  : "Guest disk usage";
        return { value: bytes(used), detail, note: null };
    }

    // Some Incus drivers expose root limits without per-volume usage.
    // Keep configured limits and shared filesystem counters out of the usage graph.
    const limit = instances?.allocated.disk_bytes;
    const knownLimit = limit != null && limit > 0;
    return {
        value: knownLimit ? bytes(limit) : bytes(storage.total_bytes),
        detail: knownLimit ? "Configured disk limits" : "Backing capacity",
        note: instances
            ? "vNode reported no guest disk usage measurements."
            : "vNode could not read the instance inventory.",
    };
}

export function SystemReport({ report }: { report: Report }) {
    const { history, sample } = report;
    const host = sample?.host;
    if (!host)
        return (
            <>
                <CheckHistory history={history} />
                <p className="muted">
                    No current system report. Check the connection status above.
                </p>
            </>
        );
    const { cpu, memory, storage, load } = host;
    const { placement_score, load_offset } = report;
    const pool = poolReading(host);
    const metrics = [
        {
            key: "cpu",
            label: "CPU",
            icon: Cpu,
            value: percent(cpu.utilization_percent),
            detail: (cpu.logical_cores ?? "—") + " logical cores",
        },
        {
            key: "memory",
            label: "Memory",
            icon: MemoryStick,
            value: percent(usage(memory)),
            detail:
                bytes(memory.used_bytes) + " of " + bytes(memory.total_bytes),
        },
        {
            key:
                storage.pool_used_bytes != null
                    ? "pool_used_bytes"
                    : "pool_disk_bytes",
            label: "Pool · " + storage.pool,
            icon: HardDrive,
            value: pool.value,
            detail: pool.detail,
        },
        {
            key: "load_score",
            label: "vNode load",
            icon: Gauge,
            value: load ? (placement_score ?? load.score) + " / 100" : "—",
            detail: !load
                ? "No current score"
                : placement_score == null
                  ? "Raw load · Placement paused"
                  : load_offset
                    ? `Raw ${load.score} · Offset ${signedOffset(load_offset)}`
                    : "Usage and allocations",
        },
    ] as const;
    return (
        <>
            <div className="node-metrics">
                {metrics.map((metric) => (
                    <div key={metric.key}>
                        <span>
                            <metric.icon size={16} />
                            {metric.label}
                            {metric.key === "load_score" && (
                                <NodeLoadInfo report={report} />
                            )}
                        </span>
                        <strong>{metric.value}</strong>
                        <small>{metric.detail}</small>
                        {metric.key === "load_score" && !load ? (
                            <small>
                                {host.provisioning?.limits_complete === false
                                    ? "Some guest limits are missing."
                                    : "Requires a recent vNode version and complete readings."}
                            </small>
                        ) : metric.key === "pool_disk_bytes" && pool.note ? (
                            <small>{pool.note}</small>
                        ) : (
                            <Trend
                                history={history}
                                metric={metric.key}
                                loadOffset={
                                    placement_score == null ? 0 : load_offset
                                }
                            />
                        )}
                    </div>
                ))}
            </div>
            <CheckHistory history={history} />
            <section>
                <h3>System report</h3>
                <dl className="node-facts">
                    {[
                        ["Processor", cpu.model ?? "—"],
                        ["Architecture", cpu.architecture],
                        ["Physical cores", cpu.physical_cores ?? "—"],
                        ["Uptime", duration(host.uptime_seconds)],
                        [
                            "Linux load average · 1, 5, 15 min",
                            host.load_average
                                ?.map((n) => n.toFixed(2))
                                .join(" / ") ?? "—",
                        ],
                        ["Available memory", bytes(memory.available_bytes)],
                        ["Backing storage used", bytes(storage.used_bytes)],
                        [
                            "Backing storage free",
                            bytes(storage.available_bytes),
                        ],
                        ["Sampled", sampleTime(sample.sampled_at_ms)],
                    ].map(([label, value]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
            </section>
            <section>
                <h3>Instance capacity</h3>
                <Headroom host={host} />
            </section>
            <section>
                <h3>Host interfaces</h3>
                <Interfaces network={host.network} />
            </section>
        </>
    );
}
