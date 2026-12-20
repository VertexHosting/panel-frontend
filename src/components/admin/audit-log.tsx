"use client";

import { useState } from "react";
import {
    Box,
    ChevronDown,
    KeyRound,
    Layers,
    RefreshCw,
    Server,
    Settings2,
    Shield,
    Terminal,
    UserRound,
    Users,
} from "lucide-react";
import { allowed, useAuth } from "@/lib/auth";
import { date, useData } from "@/lib/data";
import { Empty, ErrorNotice, PageHeader, Skeleton } from "../common";
import { MemberProfileCard } from "../member-profile";
import type { Permission } from "../permission-list";
import { Button } from "../ui/button";
import {
    accountFallback,
    actionLabel,
    details,
    subject,
    type AuditEvent,
} from "./audit-details";
import "./audit-log.css";

type Page = { events: AuditEvent[]; next_cursor: string | null };
const icons: Record<string, typeof Shield> = {
    instance: Box,
    instances: Box,
    user: UserRound,
    vnode: Server,
    location: Server,
    api_key: KeyRound,
    panel_api_key: KeyRound,
    workspace: Users,
    panel_settings: Settings2,
    panel_config: Settings2,
    theme: Layers,
    extension: Layers,
    blueprint: Layers,
};
function Actor({
    event,
    canViewUsers,
}: {
    event: AuditEvent;
    canViewUsers: boolean;
}) {
    if (event.actor && !event.metadata.panel_api_key_id)
        return <MemberProfileCard member={event.actor} />;
    const key = !!event.metadata.panel_api_key_id;
    const Icon = key ? KeyRound : event.actor_id ? UserRound : Terminal;
    return (
        <span className="audit-account">
            <span className="member-avatar">
                <Icon size={16} />
            </span>
            <span>
                {accountFallback(event, canViewUsers)}
                {key && event.panel_key_name && <small>Panel API key</small>}
            </span>
        </span>
    );
}

function AuditRow({
    event,
    catalog,
    canViewUsers,
}: {
    event: AuditEvent;
    catalog: Permission[];
    canViewUsers: boolean;
}) {
    const [open, toggle] = useState(false);
    const Icon = icons[event.action.split(".")[0]] ?? Shield;
    const title = actionLabel(event.action);
    const subtitle = subject(event);
    const target = event.target_user;
    const panelKey = !!event.metadata.panel_api_key_id;
    const timestamp = new Date(event.created_at).toLocaleString(undefined, {
        dateStyle: "long",
        timeStyle: "long",
    });
    const deleted = event.action === "user.deleted";
    const related = event.target_user_id || target || deleted;
    return (
        <li className="audit-row">
            <div className="audit-summary">
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={"event-" + event.id}
                    className="audit-toggle"
                    onClick={() => toggle(!open)}
                >
                    <Icon size={18} aria-hidden />
                    <span>
                        <strong>{title}</strong>
                        {subtitle && <small>{subtitle}</small>}
                    </span>
                </button>
                <div className="audit-actor">
                    <Actor event={event} canViewUsers={canViewUsers} />
                </div>
                <time dateTime={event.created_at}>
                    {date(event.created_at)}
                </time>
                <ChevronDown size={16} aria-hidden />
            </div>
            <div id={"event-" + event.id} hidden={!open}>
                {open && (
                    <dl className="audit-details">
                        {related && (
                            <div>
                                <dt>Affected account</dt>
                                <dd>
                                    {target ? (
                                        <MemberProfileCard member={target} />
                                    ) : deleted ? (
                                        "Deleted account"
                                    ) : canViewUsers ? (
                                        "Account unavailable"
                                    ) : (
                                        "Panel account"
                                    )}
                                </dd>
                            </div>
                        )}
                        {details(event, catalog).map((f) => (
                            <div key={f.label}>
                                <dt>{f.label}</dt>
                                <dd>
                                    {f.before !== undefined && (
                                        <>
                                            <span className="audit-before">
                                                {f.before}
                                            </span>{" "}
                                            →{" "}
                                        </>
                                    )}
                                    {f.value}
                                </dd>
                            </div>
                        ))}
                        <div>
                            <dt>Recorded</dt>
                            <dd>
                                <time dateTime={event.created_at}>
                                    {timestamp}
                                </time>
                            </dd>
                        </div>
                        <div>
                            <dt>Event</dt>
                            <dd>
                                <code>{event.action}</code>
                            </dd>
                        </div>
                        {panelKey && !event.panel_key_name && (
                            <div>
                                <dt>Source</dt>
                                <dd>Panel API key</dd>
                            </div>
                        )}
                    </dl>
                )}
            </div>
        </li>
    );
}

export function AuditLog() {
    const { access } = useAuth();
    const canRead = allowed(access, 96);
    const [cursors, setCursors] = useState<string[]>([]);
    const cursor = cursors.at(-1);
    const audit = useData<Page>(
        canRead
            ? "/access/audit-log?limit=50" + (cursor ? "&before=" + cursor : "")
            : null,
    );
    const catalog = useData<Permission[]>(
        canRead && allowed(access, 10) ? "/permissions" : null,
    );
    const next = audit.data?.next_cursor;
    if (!canRead)
        return (
            <ErrorNotice message="You don’t have permission to view this page." />
        );
    return (
        <>
            <PageHeader
                title="Audit logs"
                description="Select an event to see what changed, or open an account to view its profile."
                actions={
                    <Button
                        className="secondary"
                        disabled={audit.loading || audit.refreshing}
                        onClick={() => void audit.refresh()}
                    >
                        <RefreshCw className={audit.refreshing ? "spin" : ""} />{" "}
                        Refresh
                    </Button>
                }
            />
            {audit.loading ? (
                <Skeleton />
            ) : audit.error ? (
                <ErrorNotice message={audit.error} retry={audit.refresh} />
            ) : audit.data?.events.length ? (
                <section
                    className="audit-list surface-panel"
                    aria-label="Recorded activity"
                >
                    <div className="audit-head" aria-hidden>
                        <span>Activity</span>
                        <span>Performed by</span>
                        <span>When</span>
                    </div>
                    <ol>
                        {audit.data.events.map((event) => (
                            <AuditRow
                                key={event.id}
                                event={event}
                                catalog={catalog.data ?? []}
                                canViewUsers={allowed(access, 40)}
                            />
                        ))}
                    </ol>
                </section>
            ) : (
                <Empty
                    title="No activity recorded"
                    description="Access and infrastructure changes will appear here."
                />
            )}
            <div className="pagination">
                {cursors.length > 1 && (
                    <Button
                        className="secondary"
                        onClick={() => setCursors([])}
                    >
                        Back to latest
                    </Button>
                )}
                {cursor && (
                    <Button
                        className="secondary"
                        onClick={() => setCursors(cursors.slice(0, -1))}
                    >
                        {cursors.length === 1
                            ? "Back to latest"
                            : "Newer events"}
                    </Button>
                )}
                {next && (
                    <Button
                        className="secondary"
                        onClick={() => setCursors([...cursors, next])}
                    >
                        Older events
                    </Button>
                )}
            </div>
        </>
    );
}
