"use client";

import { useState } from "react";
import { Tabs } from "radix-ui";
import { AnimatePresence } from "motion/react";
import {
    ChevronRight,
    KeyRound,
    Pencil,
    Plus,
    Radio,
    RefreshCw,
    Trash2,
    Webhook as WebhookIcon,
} from "lucide-react";
import { allowed, useAuth } from "@/lib/auth";
import { date, useData } from "@/lib/data";
import { Badge, ErrorNotice, PageHeader, Skeleton } from "@/components/common";
import { Button } from "@/components/ui/button";
import { EventPreview, CopyButton } from "./preview";
import { SigningSecret, WebhookDialog, type Action } from "./dialogs";
import {
    eventName,
    scope,
    type Cursor,
    type Labels,
    type Webhook,
    type WebhookEvent,
    type Delivery,
    type Subscription,
} from "./webhooks";
import "@/components/instances/instances.css";
import "./webhooks.css";

function Pager({
    history,
    next,
    change,
}: {
    history: string[];
    next: string | null;
    change: (history: string[]) => void;
}) {
    if (!history.length && !next) return null;
    return (
        <div className="wh-row wh-pager">
            <Button
                className="secondary"
                disabled={!history.length}
                onClick={() => change(history.slice(0, -1))}
            >
                Newer
            </Button>
            <Button
                className="secondary"
                disabled={!next}
                onClick={() => next && change([...history, next])}
            >
                Older
            </Button>
        </div>
    );
}

function pagePath(path: string, history: string[]) {
    const before = history.at(-1);
    return path + "?limit=20" + (before ? "&before=" + before : "");
}

function DeliveryRow({ delivery }: { delivery: Delivery }) {
    const pretty = JSON.stringify(delivery, null, 2);
    return (
        <details className="wh-item">
            <summary className="wh-row">
                <ChevronRight className="wh-chevron" size={16} />
                <div className="wh-grow">
                    <strong>{eventName(delivery.event)}</strong>
                    <small>
                        {date(delivery.created_at)} · {delivery.attempts}{" "}
                        {delivery.attempts === 1 ? "attempt" : "attempts"}
                    </small>
                </div>
                <span className={"wh-status wh-" + delivery.state}>
                    {delivery.last_http_status &&
                        delivery.last_http_status + " · "}
                    {delivery.state}
                </span>
            </summary>
            <div className="wh-code">
                <div className="wh-row">
                    <strong>{delivery.last_error ?? "Delivery details"}</strong>
                    <CopyButton value={pretty} label="Copy delivery details" />
                </div>
                {delivery.next_attempt_at && (
                    <small>
                        Next attempt scheduled for{" "}
                        {date(delivery.next_attempt_at)}
                    </small>
                )}
                <pre>{pretty}</pre>
            </div>
        </details>
    );
}

function EndpointDetails({
    hook,
    manage,
    rotate,
    open,
}: {
    hook: Webhook;
    manage: boolean;
    rotate: boolean;
    open: (a: Action) => void;
}) {
    const [tab, setTab] = useState<"subscriptions" | "deliveries">(
        "subscriptions",
    );
    const [subscriptionPages, setSubscriptionPages] = useState<string[]>([]);
    const [deliveryPages, setDeliveryPages] = useState<string[]>([]);
    const base = "/webhooks/" + hook.id;
    // Keep each tab's data and pagination when switching between them.
    const subscriptions = useData<
        Cursor & { subscriptions: Subscription[]; labels: Labels }
    >(pagePath(base + "/subscriptions", subscriptionPages));
    const deliveries = useData<Cursor & { deliveries: Delivery[] }>(
        pagePath(base + "/deliveries", deliveryPages),
    );
    return (
        <Tabs.Root
            className="wh-detail"
            value={tab}
            onValueChange={(value) => {
                if (value === "subscriptions" || value === "deliveries") {
                    setTab(value);
                    if (
                        value === "deliveries" &&
                        !deliveries.loading &&
                        !deliveries.refreshing
                    )
                        void deliveries.refresh();
                }
            }}
        >
            {hook.description && <p className="muted">{hook.description}</p>}
            <div className="wh-row wh-wrap">
                <Tabs.List
                    className="wh-tabs"
                    data-current={tab}
                    aria-label="Webhook details"
                >
                    <Tabs.Trigger value="subscriptions">
                        Subscriptions
                    </Tabs.Trigger>
                    <Tabs.Trigger value="deliveries">Deliveries</Tabs.Trigger>
                </Tabs.List>
                <div className="wh-actions">
                    {tab === "subscriptions" && manage && (
                        <Button
                            className="secondary"
                            onClick={() => open({ kind: "subscribe", hook })}
                        >
                            <Plus /> Add subscription
                        </Button>
                    )}
                    {tab === "deliveries" && (
                        <Button
                            className="icon-button"
                            aria-label="Refresh deliveries"
                            title="Refresh deliveries"
                            onClick={() => void deliveries.refresh()}
                            disabled={deliveries.refreshing}
                        >
                            <RefreshCw
                                className={deliveries.refreshing ? "spin" : ""}
                            />
                        </Button>
                    )}
                </div>
            </div>
            <Tabs.Content value="subscriptions" className="wh-panel">
                {subscriptions.error ? (
                    <ErrorNotice
                        message={subscriptions.error}
                        retry={subscriptions.refresh}
                    />
                ) : (
                    subscriptions.data && (
                        <>
                            {subscriptions.data.subscriptions.map((item) => (
                                <div key={item.id} className="wh-row wh-item">
                                    <Radio size={16} />
                                    <div className="wh-grow">
                                        <strong>{eventName(item.event)}</strong>
                                        <small>
                                            {scope(
                                                item.filters,
                                                subscriptions.data?.labels,
                                            )}
                                        </small>
                                    </div>
                                    {manage && (
                                        <>
                                            <Button
                                                className="icon-button"
                                                aria-label="Edit subscription"
                                                title="Edit subscription"
                                                onClick={() =>
                                                    open({
                                                        kind: "subscribe",
                                                        hook,
                                                        item,
                                                    })
                                                }
                                            >
                                                <Pencil />
                                            </Button>
                                            <Button
                                                className="icon-button"
                                                aria-label="Remove subscription"
                                                title="Remove subscription"
                                                onClick={() =>
                                                    open({
                                                        kind: "unsubscribe",
                                                        hook,
                                                        item,
                                                    })
                                                }
                                            >
                                                <Trash2 />
                                            </Button>
                                        </>
                                    )}
                                </div>
                            ))}
                            {!subscriptions.data.subscriptions.length && (
                                <p className="wh-empty muted">
                                    No subscriptions yet. This endpoint won’t
                                    receive events until you add one.
                                </p>
                            )}
                            <Pager
                                history={subscriptionPages}
                                next={subscriptions.data.next_cursor}
                                change={setSubscriptionPages}
                            />
                        </>
                    )
                )}
            </Tabs.Content>
            <Tabs.Content value="deliveries" className="wh-panel">
                {deliveries.error ? (
                    <ErrorNotice
                        message={deliveries.error}
                        retry={deliveries.refresh}
                    />
                ) : (
                    deliveries.data && (
                        <>
                            {deliveries.data.deliveries.map((item) => (
                                <DeliveryRow key={item.id} delivery={item} />
                            ))}
                            {!deliveries.data.deliveries.length && (
                                <p className="wh-empty muted">
                                    No deliveries yet. Matching events will
                                    appear here.
                                </p>
                            )}
                            <Pager
                                history={deliveryPages}
                                next={deliveries.data.next_cursor}
                                change={setDeliveryPages}
                            />
                        </>
                    )
                )}
            </Tabs.Content>
            {(manage || rotate) && (
                <div className="wh-actions wh-footer">
                    {manage && (
                        <Button
                            className="secondary"
                            onClick={() => open({ kind: "edit", hook })}
                        >
                            <Pencil /> Edit webhook
                        </Button>
                    )}
                    {rotate && (
                        <Button
                            className="secondary"
                            onClick={() => open({ kind: "rotate", hook })}
                        >
                            <KeyRound /> Rotate secret
                        </Button>
                    )}
                    {manage && (
                        <Button
                            className="icon-button"
                            title="Delete webhook"
                            aria-label="Delete webhook"
                            onClick={() => open({ kind: "delete", hook })}
                        >
                            <Trash2 />
                        </Button>
                    )}
                </div>
            )}
        </Tabs.Root>
    );
}

export default function WebhooksPage() {
    const { access } = useAuth();
    const manage = allowed(access, 196);
    const rotate = allowed(access, 197);
    const [history, setHistory] = useState<string[]>([]);
    const list = useData<Cursor & { webhooks: Webhook[] }>(
        pagePath("/webhooks", history),
    );
    const catalog = useData<{ events: WebhookEvent[] }>("/webhooks/events");
    const [expanded, setExpanded] = useState<string>();
    const [revision, setRevision] = useState(0);
    const [action, setAction] = useState<Action>();
    const [secret, setSecret] = useState<string>();
    const [showPreview, setPreview] = useState(false);
    const events = catalog.data?.events;
    const items = list.data?.webhooks;
    function refresh() {
        void list.refresh();
        setRevision((value) => value + 1);
    }
    function changed(id?: string) {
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
                        {manage && (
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
                                        {manage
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
                                    onClick={() =>
                                        setExpanded(
                                            expanded === hook.id
                                                ? undefined
                                                : hook.id,
                                        )
                                    }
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
                                    <EndpointDetails
                                        key={revision}
                                        hook={hook}
                                        manage={manage}
                                        rotate={rotate}
                                        open={setAction}
                                    />
                                )}
                            </div>
                        ))}
                        <Pager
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
                            changed={changed}
                            reveal={setSecret}
                        />
                    )
                )}
            </AnimatePresence>
        </>
    );
}
