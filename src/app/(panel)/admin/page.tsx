"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, Server } from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { usePolling } from "@/lib/use-polled-api-data";
import { formatDate } from "@/lib/format-date";
import { useApiData } from "@/lib/use-api-data";
import { adminTools } from "@/components/navigation/links";
import { Empty, Skeleton, ErrorNotice } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import { actionLabel } from "@/features/audit/audit-details";
import { useAuth } from "@/features/auth/session";
import { NodeStatus } from "@/features/vnodes/health";
import type { NodeSummary } from "@/features/vnodes/telemetry";

export default function AdminOverview() {
    const { access } = useAuth();
    const nodes = useApiData<{
        vnodes: (NodeSummary & {
            id: string;
            label: string;
            endpoint: string;
        })[];
    }>(hasPermission(access, Permission.VNodesView) ? "/vnodes?limit=5" : null);
    usePolling(
        hasPermission(access, Permission.VNodesView) &&
            (hasPermission(access, Permission.VNodesHealth) ||
                hasPermission(access, Permission.VNodesReport)) &&
            !nodes.loading &&
            !nodes.refreshing,
        30000,
        nodes.refresh,
    );
    const events = useApiData<{
        events: { id: string; action: string; created_at: string }[];
    }>(
        hasPermission(access, Permission.AuditLogView)
            ? "/access/audit-log?limit=5"
            : null,
    );
    const tools = adminTools.filter((item) => hasPermission(access, item.bit));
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
                {hasPermission(access, Permission.VNodesView) && (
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
                                    <NodeStatus node={node} />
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
                {hasPermission(access, Permission.AuditLogView) && (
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
                                                {actionLabel(event.action)}
                                            </strong>
                                            <time>
                                                {formatDate(event.created_at)}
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
