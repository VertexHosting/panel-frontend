import { useState } from "react";
import { Tabs } from "radix-ui";
import {
    ChevronRight,
    KeyRound,
    Pencil,
    Plus,
    Radio,
    RefreshCw,
    Trash2,
} from "lucide-react";
import { formatDate } from "@/lib/format-date";
import { useApiData } from "@/lib/use-api-data";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { CopyButton } from "./preview";
import type { Action } from "./dialogs";
import {
    eventName,
    scope,
    type Cursor,
    type Labels,
    type Webhook,
    type Delivery,
    type Subscription,
} from "./webhooks";
import { WebhookPager, webhookPagePath } from "./pagination";

export function WebhookDetails({
    hook,
    canManage,
    canRotate,
    openDialog,
}: {
    hook: Webhook;
    canManage: boolean;
    canRotate: boolean;
    openDialog: (action: Action) => void;
}) {
    const [tab, setTab] = useState<"subscriptions" | "deliveries">(
        "subscriptions",
    );
    const [subscriptionPages, setSubscriptionPages] = useState<string[]>([]);
    const [deliveryPages, setDeliveryPages] = useState<string[]>([]);
    const base = "/webhooks/" + hook.id;
    // Keep each tab's data and pagination when switching between them.
    const subscriptions = useApiData<
        Cursor & { subscriptions: Subscription[]; labels: Labels }
    >(webhookPagePath(base + "/subscriptions", subscriptionPages));
    const deliveries = useApiData<Cursor & { deliveries: Delivery[] }>(
        webhookPagePath(base + "/deliveries", deliveryPages),
    );
    const subscriptionList = subscriptions.data;
    const deliveryList = deliveries.data;

    function changeTab(value: string) {
        if (value !== "subscriptions" && value !== "deliveries") return;
        setTab(value);
        if (
            value === "deliveries" &&
            !deliveries.loading &&
            !deliveries.refreshing
        ) {
            void deliveries.refresh();
        }
    }

    return (
        <Tabs.Root className="wh-detail" value={tab} onValueChange={changeTab}>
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
                    {tab === "subscriptions" && canManage && (
                        <Button
                            className="secondary"
                            onClick={() =>
                                openDialog({ kind: "subscribe", hook })
                            }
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
                    subscriptionList && (
                        <>
                            {subscriptionList.subscriptions.map((item) => (
                                <SubscriptionRow
                                    key={item.id}
                                    item={item}
                                    labels={subscriptionList.labels}
                                    hook={hook}
                                    canManage={canManage}
                                    openDialog={openDialog}
                                />
                            ))}
                            {!subscriptionList.subscriptions.length && (
                                <p className="wh-empty muted">
                                    No subscriptions yet. This endpoint won’t
                                    receive events until you add one.
                                </p>
                            )}
                            <WebhookPager
                                history={subscriptionPages}
                                next={subscriptionList.next_cursor}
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
                    deliveryList && (
                        <>
                            {deliveryList.deliveries.map((item) => (
                                <DeliveryRow key={item.id} delivery={item} />
                            ))}
                            {!deliveryList.deliveries.length && (
                                <p className="wh-empty muted">
                                    No deliveries yet. Matching events will
                                    appear here.
                                </p>
                            )}
                            <WebhookPager
                                history={deliveryPages}
                                next={deliveryList.next_cursor}
                                change={setDeliveryPages}
                            />
                        </>
                    )
                )}
            </Tabs.Content>
            {(canManage || canRotate) && (
                <div className="wh-actions wh-footer">
                    {canManage && (
                        <Button
                            className="secondary"
                            onClick={() => openDialog({ kind: "edit", hook })}
                        >
                            <Pencil /> Edit webhook
                        </Button>
                    )}
                    {canRotate && (
                        <Button
                            className="secondary"
                            onClick={() => openDialog({ kind: "rotate", hook })}
                        >
                            <KeyRound /> Rotate secret
                        </Button>
                    )}
                    {canManage && (
                        <Button
                            className="icon-button"
                            title="Delete webhook"
                            aria-label="Delete webhook"
                            onClick={() => openDialog({ kind: "delete", hook })}
                        >
                            <Trash2 />
                        </Button>
                    )}
                </div>
            )}
        </Tabs.Root>
    );
}

function SubscriptionRow({
    item,
    labels,
    hook,
    canManage,
    openDialog,
}: {
    item: Subscription;
    labels: Labels;
    hook: Webhook;
    canManage: boolean;
    openDialog: (action: Action) => void;
}) {
    return (
        <div className="wh-row wh-item">
            <Radio size={16} />
            <div className="wh-grow">
                <strong>{eventName(item.event)}</strong>
                <small>{scope(item.filters, labels)}</small>
            </div>
            {canManage && (
                <>
                    <Button
                        className="icon-button"
                        aria-label="Edit subscription"
                        title="Edit subscription"
                        onClick={() =>
                            openDialog({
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
                            openDialog({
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
    );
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
                        {formatDate(delivery.created_at)} · {delivery.attempts}{" "}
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
                        {formatDate(delivery.next_attempt_at)}
                    </small>
                )}
                <pre>{pretty}</pre>
            </div>
        </details>
    );
}
