import { useState } from "react";
import { KeyRound, Radio, Webhook as WebhookIcon } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Confirm, Dialog } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { EventSelector, SubscriptionFilters } from "./selectors";
import { CopyButton } from "./preview";
import {
    eventName,
    type Filters,
    type Subscription,
    type Webhook,
    type WebhookEvent,
} from "./webhooks";

export type Action =
    | { kind: "create" }
    | { kind: "edit" | "rotate" | "delete"; hook: Webhook }
    | { kind: "subscribe"; hook: Webhook; item?: Subscription }
    | { kind: "unsubscribe"; hook: Webhook; item: Subscription };

type Callbacks = {
    close: () => void;
    changed: (id?: string) => void;
    reveal: (secret: string) => void;
};

export function SigningSecret({
    value,
    close,
}: {
    value: string;
    close: () => void;
}) {
    return (
        <Dialog
            title="Save your signing secret"
            icon={KeyRound}
            onClose={close}
            description="Your receiver needs this to verify webhook signatures. Copy it now. You can only see it once."
        >
            <div className="wh-row wh-secret">
                <code>{value}</code>
                <CopyButton value={value} label="Copy signing secret" />
            </div>
            <div className="dialog-actions">
                <Button onClick={close}>Done</Button>
            </div>
        </Dialog>
    );
}

function WebhookForm({
    hook,
    close,
    changed,
    reveal,
}: Callbacks & { hook?: Webhook }) {
    const [enabled, setEnabled] = useState(hook?.enabled ?? true);
    const [url, setUrl] = useState(hook?.url ?? "");
    const changing = hook && hook.url !== url.trim();
    return (
        <FormDialog
            title={hook ? "Edit webhook" : "New webhook"}
            icon={WebhookIcon}
            description={
                hook
                    ? "Pausing skips new events and holds pending deliveries."
                    : "Choose where to send signed events. Add subscriptions after saving."
            }
            action={hook ? "Save changes" : "Create webhook"}
            onClose={close}
            submit={async (form) => {
                const name = String(form.get("name")).trim();
                const description =
                    String(form.get("description")).trim() || null;
                if (hook) {
                    const changes = {
                        ...(name !== hook.name && { name }),
                        ...(description !== hook.description && {
                            description,
                        }),
                        ...(changing && { url: url.trim() }),
                        ...(enabled !== hook.enabled && { enabled }),
                    };
                    if (!Object.keys(changes).length) return;
                    await api("/webhooks/" + hook.id, "PATCH", changes);
                    changed(hook.id);
                    toast.success("Webhook updated");
                } else {
                    const created = await api<
                        Webhook & { signing_secret: string }
                    >("/webhooks", "POST", {
                        name,
                        description,
                        url: url.trim(),
                        enabled,
                    });
                    changed(created.id);
                    reveal(created.signing_secret);
                }
            }}
        >
            <Label>
                Name
                <Input
                    required
                    name="name"
                    defaultValue={hook?.name}
                    maxLength={300}
                    placeholder="Provisioning"
                />
            </Label>
            <Label>
                Endpoint URL
                <Input
                    required
                    type="url"
                    pattern="https://.*"
                    title="Use a public HTTPS URL"
                    maxLength={2048}
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="https://example.com/webhooks/vpanel"
                />
            </Label>
            {changing && (
                <p className="wh-warn">
                    Changing the URL cancels pending deliveries. The signing
                    secret stays the same.
                </p>
            )}
            <Label>
                Description
                <Textarea
                    name="description"
                    rows={2}
                    defaultValue={hook?.description ?? ""}
                    maxLength={5000}
                    placeholder="Optional notes about this integration"
                />
            </Label>
            <div className="wh-row">
                <Label htmlFor="wh-enabled">Enabled</Label>
                <Switch
                    id="wh-enabled"
                    checked={enabled}
                    onCheckedChange={setEnabled}
                />
            </div>
        </FormDialog>
    );
}

function SubscriptionForm({
    hook,
    item,
    events,
    close,
    changed,
}: Pick<Callbacks, "changed" | "close"> & {
    hook: Webhook;
    item?: Subscription;
    events: WebhookEvent[];
}) {
    const [slug, setSlug] = useState(item?.event ?? events[0].event);
    const event = events.find((e) => e.event === slug);
    const [filters, setFilters] = useState<Filters>(item?.filters ?? {});
    const base = "/webhooks/" + hook.id + "/subscriptions";
    return (
        <FormDialog
            title={item ? "Edit subscription" : "New subscription"}
            icon={Radio}
            description={
                "Choose what " +
                hook.name +
                " receives. Each matching subscription sends a separate delivery."
            }
            action={item ? "Save changes" : "Subscribe"}
            onClose={close}
            disabled={!event}
            submit={async () => {
                await api(
                    item ? base + "/" + item.id : base,
                    item ? "PATCH" : "POST",
                    { event: slug, filters },
                );
                changed(hook.id);
                toast.success(item ? "Subscription updated" : "Subscribed");
            }}
        >
            <EventSelector
                events={events}
                slug={slug}
                select={(next) => {
                    setSlug(next.event);
                    setFilters(
                        Object.fromEntries(
                            Object.entries(filters).filter(([field]) =>
                                next.allowed_filters.includes(field),
                            ),
                        ),
                    );
                }}
            />
            {event && (
                <SubscriptionFilters
                    fields={event.allowed_filters}
                    filters={filters}
                    change={setFilters}
                />
            )}
            <p className="muted">
                {Object.keys(filters).length
                    ? "Only events matching all selected filters will be delivered."
                    : "This subscription will receive every occurrence of this event across the panel."}
            </p>
        </FormDialog>
    );
}

export function WebhookDialog({
    action,
    events,
    ...callbacks
}: Callbacks & { action: Action; events: WebhookEvent[] }) {
    if (action.kind === "create") return <WebhookForm {...callbacks} />;
    const { hook } = action;
    const { close, changed, reveal } = callbacks;
    const path = "/webhooks/" + hook.id;
    switch (action.kind) {
        case "edit":
            return <WebhookForm {...callbacks} hook={hook} />;
        case "subscribe":
            return (
                <SubscriptionForm
                    {...callbacks}
                    hook={hook}
                    item={action.item}
                    events={events}
                />
            );
        case "rotate":
            return (
                <Confirm
                    title="Rotate signing secret?"
                    description={
                        "Update " +
                        hook.name +
                        "’s receiver immediately. The current secret will stop working for new attempts."
                    }
                    action="Rotate secret"
                    onClose={close}
                    onConfirm={async () => {
                        const result = await api<{ signing_secret: string }>(
                            path + "/rotate-secret",
                            "POST",
                        );
                        reveal(result.signing_secret);
                        changed(hook.id);
                    }}
                />
            );
        case "delete":
            return (
                <Confirm
                    title="Delete webhook?"
                    description={
                        "This removes " +
                        hook.name +
                        ", its subscriptions, pending deliveries and history."
                    }
                    action="Delete webhook"
                    onClose={close}
                    onConfirm={async () => {
                        await api(path, "DELETE");
                        changed();
                    }}
                />
            );
        case "unsubscribe":
            return (
                <Confirm
                    title="Remove subscription?"
                    description={
                        "This deletes the delivery history and any pending deliveries for this " +
                        eventName(action.item.event) +
                        " subscription."
                    }
                    action="Remove"
                    onClose={close}
                    onConfirm={async () => {
                        await api(
                            path + "/subscriptions/" + action.item.id,
                            "DELETE",
                        );
                        changed(hook.id);
                    }}
                />
            );
    }
}
