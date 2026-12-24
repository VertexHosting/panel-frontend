"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    ChevronRight,
    Plus,
    RefreshCw,
    Webhook as WebhookIcon,
} from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Badge, ErrorNotice, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import { EventPreview } from "@/features/webhooks/preview";
import {
    SigningSecret,
    WebhookDialog,
    type Action,
} from "@/features/webhooks/dialogs";
import type {
    Cursor,
    Webhook,
    WebhookEvent,
} from "@/features/webhooks/webhooks";
import { WebhookDetails } from "@/features/webhooks/details";
import { WebhookPager, webhookPagePath } from "@/features/webhooks/pagination";
import "@/features/instances/instances.css";
import "@/features/webhooks/webhooks.css";

export default function WebhooksPage() {
    const { access } = useAuth();
    const canManage = hasPermission(access, Permission.WebhooksManage);
    const canRotate = hasPermission(access, Permission.WebhooksSecrets);
    const [history, setHistory] = useState<string[]>([]);
    const list = useApiData<Cursor & { webhooks: Webhook[] }>(
        webhookPagePath("/webhooks", history),
    );
    const catalog = useApiData<{ events: WebhookEvent[] }>("/webhooks/events");
    const [expanded, setExpanded] = useState<string>();
    const [revision, setRevision] = useState(0);
    const [action, setAction] = useState<Action>();
    const [secret, setSecret] = useState<string>();
    const [showPreview, setPreview] = useState(false);
    const events = catalog.data?.events;
    const items = list.data?.webhooks;

    function toggleEndpoint(id: string) {
        setExpanded(expanded === id ? undefined : id);
    }

    function refresh() {
        void list.refresh();
        setRevision((value) => value + 1);
    }

    function onWebhookChanged(id?: string) {
        if (action?.kind === "create" || action?.kind === "delete") {
            setHistory([]);
            setPreview(false);
        }
        setExpanded(id);
        refresh();
    }

    return (
        <>
            <PageHeader
                title="Webhooks"
                description="Send signed events to your apps over HTTPS."
                actions={
                    <>
                        <Button
                            className="icon-button"
                            title="Refresh webhooks"
                            aria-label="Refresh webhooks"
                            onClick={refresh}
                            disabled={list.refreshing || list.loading}
                        >
                            <RefreshCw
                                className={list.refreshing ? "spin" : ""}
                            />
                        </Button>
                        {!!events?.length && (
                            <Button
                                className="secondary"
                                aria-expanded={showPreview}
                                onClick={() => setPreview(!showPreview)}
                            >
                                {showPreview ? "Hide preview" : "Preview event"}
                            </Button>
                        )}
                        {canManage && (
                            <Button
                                onClick={() => setAction({ kind: "create" })}
                            >
                                <Plus />
                                New webhook
                            </Button>
                        )}
                    </>
                }
            />
            <div className="wh-stack">
                {catalog.error && (
                    <ErrorNotice
                        message={catalog.error}
                        retry={catalog.refresh}
                    />
                )}
                {list.error && (
                    <ErrorNotice message={list.error} retry={list.refresh} />
                )}
                {(list.loading || catalog.loading) && <Skeleton />}
                {showPreview && !!events?.length && (
                    <EventPreview events={events} />
                )}
                {items && !list.error && (
                    <section className="surface-panel wh-endpoints">
                        <div className="section-heading">
                            <h2>Endpoints</h2>
                        </div>
                        {!items.length && (
                            <div className="wh-row wh-blank">
                                <WebhookIcon size={22} />
                                <div className="wh-grow">
                                    <strong>No endpoints yet</strong>
                                    <small>
                                        {canManage
                                            ? "Create a webhook, save its signing secret, then subscribe to the events you want."
                                            : "An admin can add an endpoint to start receiving events."}
                                    </small>
                                </div>
                            </div>
                        )}
                        {items.map((hook) => (
                            <div key={hook.id} className="wh-hook">
                                <button
                                    className="wh-row wh-summary"
                                    aria-expanded={expanded === hook.id}
                                    onClick={() => toggleEndpoint(hook.id)}
                                >
                                    <WebhookIcon size={20} />
                                    <span className="wh-grow">
                                        <strong>{hook.name}</strong>
                                        <small>{hook.origin}</small>
                                    </span>
                                    <Badge warning={!hook.enabled}>
                                        {hook.enabled ? "Enabled" : "Paused"}
                                    </Badge>
                                    <ChevronRight
                                        size={17}
                                        className="wh-chevron"
                                    />
                                </button>
                                {expanded === hook.id && !!events?.length && (
                                    <WebhookDetails
                                        key={revision}
                                        hook={hook}
                                        canManage={canManage}
                                        canRotate={canRotate}
                                        openDialog={setAction}
                                    />
                                )}
                            </div>
                        ))}
                        <WebhookPager
                            history={history}
                            next={list.data?.next_cursor ?? null}
                            change={setHistory}
                        />
                    </section>
                )}
            </div>
            <AnimatePresence mode="wait">
                {secret ? (
                    <SigningSecret
                        key="secret"
                        value={secret}
                        close={() => setSecret(undefined)}
                    />
                ) : (
                    action && (
                        <WebhookDialog
                            key={action.kind}
                            action={action}
                            events={events ?? []}
                            close={() => setAction(undefined)}
                            changed={onWebhookChanged}
                            reveal={setSecret}
                        />
                    )
                )}
            </AnimatePresence>
        </>
    );
}
