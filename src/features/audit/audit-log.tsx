"use client";

import { memo, useLayoutEffect, useRef, useState } from "react";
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
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Empty, ErrorNotice, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import type { PermissionDetails } from "@/components/permission-list";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import { MemberProfileCard } from "@/features/users/member-profile";
import {
    accountFallback,
    actionLabel,
    details,
    subject,
    type AuditEvent,
} from "./audit-details";
import { AuditPager, useAuditPages } from "./audit-pagination";
import "./audit-log.css";

const emptyCatalog: PermissionDetails[] = [];
const shortDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
});
const fullDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "long",
    timeStyle: "long",
});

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

const AuditRow = memo(function AuditRow({
    event,
    catalog,
    canViewUsers,
}: {
    event: AuditEvent;
    catalog: PermissionDetails[];
    canViewUsers: boolean;
}) {
    // Mount details on the first click and keep them around for the closing transition.
    const [open, setOpen] = useState<boolean>();
    const Icon = icons[event.action.split(".")[0]] ?? Shield;
    const title = actionLabel(event.action);
    const subtitle = subject(event);
    const target = event.target_user;
    const panelKey = !!event.metadata.panel_api_key_id;
    const timestamp = new Date(event.created_at);
    const deleted = event.action === "user.deleted";
    const related = event.target_user_id || target || deleted;
    return (
        <li className="audit-row">
            <div className="audit-summary">
                <button
                    type="button"
                    aria-expanded={!!open}
                    aria-controls={"event-" + event.id}
                    className="audit-toggle"
                    onClick={() => setOpen(!open)}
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
                    {shortDate.format(timestamp)}
                </time>
                <ChevronDown size={16} aria-hidden />
            </div>
            <div
                id={"event-" + event.id}
                className="audit-expansion"
                inert={!open}
            >
                <div>
                    {open !== undefined && (
                        <dl className="audit-details">
                            {related && (
                                <div>
                                    <dt>Affected account</dt>
                                    <dd>
                                        {target ? (
                                            <MemberProfileCard
                                                member={target}
                                            />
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
                                        {fullDate.format(timestamp)}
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
            </div>
        </li>
    );
});

export function AuditLog() {
    const { user, access } = useAuth();
    if (!hasPermission(access, Permission.AuditLogView))
        return (
            <ErrorNotice message="You don’t have permission to view this page." />
        );

    // Live names and profiles in each page depend on the viewer's grants.
    return <AuditHistory key={user.id + ":" + access.effective_permissions} />;
}

function AuditHistory() {
    const { access } = useAuth();
    const { page, pending, error, load } = useAuditPages();
    const list = useRef<HTMLElement>(null);
    const canViewUsers = hasPermission(access, Permission.UsersView);
    const catalog = useApiData<PermissionDetails[]>(
        hasPermission(access, Permission.PermissionsViewCatalog)
            ? "/permissions"
            : null,
    );

    useLayoutEffect(() => {
        if (!page?.fromFooter || !list.current) return;
        list.current.focus({ preventScroll: true });
        // Skip the long scroll through 50 rows and keep the heading clear of the floating nav.
        window.scrollTo({ top: 0, behavior: "instant" });
    }, [page]);

    const refreshing = page && pending?.cursors.length === page.cursors.length;
    return (
        <>
            <PageHeader
                title="Audit logs"
                description="Select an event to see what changed, or open an account to view its profile."
                actions={
                    <Button
                        className="secondary"
                        disabled={!!pending}
                        onClick={() => load(page?.cursors ?? [])}
                    >
                        <RefreshCw className={refreshing ? "spin" : ""} />{" "}
                        Refresh
                    </Button>
                }
            />
            <span className="sr-only" role="status">
                {pending
                    ? "Loading audit events"
                    : page &&
                      `Page ${page.cursors.length + 1}, ${page.events.length} events`}
            </span>
            {error ? (
                <ErrorNotice message={error} retry={() => load([])} />
            ) : !page ? (
                <Skeleton />
            ) : page.events.length || page.cursors.length ? (
                <section
                    ref={list}
                    className="audit-list surface-panel"
                    aria-label="Recorded activity"
                    aria-busy={!!pending}
                    tabIndex={-1}
                >
                    <AuditPager page={page} busy={!!pending} load={load} />
                    <div className="audit-head" aria-hidden>
                        <span>Activity</span>
                        <span>Performed by</span>
                        <span>When</span>
                    </div>
                    <ol key={page.cursors.at(-1) ?? "latest"}>
                        {page.events.map((event) => (
                            <AuditRow
                                key={event.id}
                                event={event}
                                catalog={catalog.data ?? emptyCatalog}
                                canViewUsers={canViewUsers}
                            />
                        ))}
                    </ol>
                    {!page.events.length && (
                        <p className="audit-end">No older events.</p>
                    )}
                    <AuditPager
                        page={page}
                        busy={!!pending}
                        load={load}
                        footer
                    />
                </section>
            ) : (
                <Empty
                    title="No activity recorded"
                    description="Access and infrastructure changes will appear here."
                />
            )}
        </>
    );
}
