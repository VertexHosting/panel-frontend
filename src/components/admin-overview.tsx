"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, Server } from "lucide-react";
import { adminTools } from "@/lib/admin-navigation";
import { useAuth, allowed } from "@/lib/auth";
import { NodeStatus } from "./node-monitor";
import { type Health, usePolling } from "@/lib/node-telemetry";
import { date, useData } from "@/lib/data";
import { Empty, PageHeader, Skeleton, ErrorNotice } from "./common";

export function AdminOverview() {
    const { access } = useAuth();
    const nodes = useData<{
        vnodes: {
            id: string;
            label: string;
            endpoint: string;
            maintenance_mode: boolean;
            health?: Health;
        }[];
    }>(allowed(access, 80) ? "/vnodes?limit=5" : null);
    usePolling(
        allowed(access, 80) &&
            allowed(access, 87) &&
            !nodes.loading &&
            !nodes.refreshing,
        30000,
        nodes.refresh,
    );
    const events = useData<{
        events: { id: string; action: string; created_at: string }[];
    }>(allowed(access, 96) ? "/access/audit-log?limit=5" : null);
    const tools = adminTools.filter((item) => allowed(access, item.bit));
    return (
        <div data-vp="admin-overview" className="admin-home">
            <PageHeader title="Administration" />
            {!tools.length && (
                <Empty
                    showIcon={false}
                    title="No admin sections available"
                    description="Your roles allow access to the panel but don’t grant access to any sections yet."
                />
            )}
            {tools.length > 0 && (
                <div className="overview-links">
                    {tools.map((item) => (
                        <Link href={item.href} key={item.href}>
                            <span className="overview-icon">
                                <item.icon size={21} />
                            </span>
                            <span>
                                <strong>{item.label}</strong>
                                <small>{item.detail}</small>
                            </span>
                            <ArrowUpRight size={17} />
                        </Link>
                    ))}
                </div>
            )}
            <div className="operations-grid">
                {allowed(access, 80) && (
                    <section className="surface-panel">
                        <div className="section-heading">
                            <div className="section-title">
                                <Server size={16} />
                                <h2>Recent vNodes</h2>
                            </div>
                            <Link href="/admin/vnodes">
                                View all <ArrowRight size={13} />
                            </Link>
                        </div>
                        {nodes.loading ? (
                            <Skeleton />
                        ) : nodes.error ? (
                            <ErrorNotice
                                message={nodes.error}
                                retry={nodes.refresh}
                            />
                        ) : nodes.data?.vnodes.length ? (
                            nodes.data.vnodes.map((node) => (
                                <Link
                                    className="compact-resource-row"
                                    key={node.id}
                                    href={`/admin/vnodes/${node.id}`}
                                >
                                    <span className="node-glyph">
                                        <Server size={17} />
                                    </span>
                                    <span>
                                        <strong>{node.label}</strong>
                                        <small>{node.endpoint}</small>
                                    </span>
                                    <NodeStatus
                                        health={node.health}
                                        maintenance={node.maintenance_mode}
                                    />
                                    <ArrowUpRight size={14} />
                                </Link>
                            ))
                        ) : (
                            <Empty
                                title="No vNodes registered"
                                description="Add a vNode location, then register a vNode."
                                action={
                                    <Link
                                        className="button secondary"
                                        href="/admin/vnodes"
                                    >
                                        Manage vNodes
                                        <ArrowRight size={14} />
                                    </Link>
                                }
                            />
                        )}
                    </section>
                )}
                {allowed(access, 96) && (
                    <section className="surface-panel activity-panel">
                        <div className="section-heading">
                            <div className="section-title">
                                <Clock3 size={16} />
                                <h2>Latest activity</h2>
                            </div>
                            <Link href="/admin/audit">
                                All activity
                                <ArrowRight size={13} />
                            </Link>
                        </div>
                        {events.loading ? (
                            <Skeleton />
                        ) : events.error ? (
                            <ErrorNotice
                                message={events.error}
                                retry={events.refresh}
                            />
                        ) : events.data?.events.length ? (
                            <ol className="activity-feed">
                                {events.data.events.map((event) => (
                                    <li key={event.id}>
                                        <span className="activity-pin" />
                                        <div>
                                            <strong>
                                                {event.action
                                                    .split(/[._-]/)
                                                    .map((part, i) =>
                                                        i === 0
                                                            ? part[0].toUpperCase() +
                                                              part.slice(1)
                                                            : part,
                                                    )
                                                    .join(" ")
                                                    .replace(
                                                        /^Vnode\b/,
                                                        "vNode",
                                                    )
                                                    .replace(
                                                        /^Vnodes\b/,
                                                        "vNodes",
                                                    )}
                                            </strong>
                                            <time>
                                                {date(event.created_at)}
                                            </time>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <div className="quiet-empty">
                                <Clock3 size={22} />
                                <p>No changes recorded yet</p>
                            </div>
                        )}
                    </section>
                )}
            </div>
        </div>
    );
}
