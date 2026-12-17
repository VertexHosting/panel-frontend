"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence } from "motion/react";
import {
    Cable,
    ChevronDown,
    LoaderCircle,
    Network,
    Plus,
    RefreshCcw,
    Waypoints,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import type { Bridge, NetworkItem } from "@/lib/node-telemetry";
import { BridgeFields, PoolFields } from "./node-network-fields";
import { networkInput, type NetworkResource } from "@/lib/node-network-input";
import { Confirm, Dialog, ErrorNotice } from "./common";
import { Button } from "./ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import "./node-network-actions.css";

export const resources = {
    networks: {
        bit: 91,
        update: 97,
        remove: 98,
        title: "Network",
        icon: Network,
    },
    "ip-pools": {
        bit: 92,
        update: 99,
        remove: 100,
        title: "IP pool",
        icon: Waypoints,
    },
    "port-pools": {
        bit: 93,
        update: 101,
        remove: 102,
        title: "Port pool",
        icon: Cable,
    },
} as const;

export type Target = { base: string; bridges: Bridge[]; refresh: () => void };

export function NetworkEditor({
    item,
    allocations = false,
    kind,
    base,
    bridges,
    refresh,
    close,
}: Target & {
    kind: NetworkResource;
    allocations?: boolean;
    item?: NetworkItem;
    close: () => void;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [uncertain, setUncertain] = useState(false);
    const bridge = kind === "networks";
    const blocked = !bridge && !bridges.length;
    const title = allocations
        ? "Add allocations"
        : (item ? "Edit " : "Create ") +
          (bridge ? "network" : resources[kind].title);
    const path =
        base + "/" + kind + (item ? "/" + encodeURIComponent(item.name) : "");
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || uncertain || blocked) return;
        setError("");
        let body;
        try {
            const form = new FormData(event.currentTarget);
            if (allocations && !String(form.get("name") ?? "").trim()) {
                const ip = String(form.get("listen_address"))
                    .trim()
                    .replace(/[.:]+/g, "-");
                const first = String(form.get("ports"))
                    .trim()
                    .match(/^\d+/)?.[0];
                form.set(
                    "name",
                    [form.get("protocol"), first, ip].join("-").slice(0, 48),
                );
            }
            body = networkInput(kind, form);
        } catch (reason) {
            setError((reason as Error).message);
            return;
        }
        setBusy(true);
        try {
            await api(path, item ? "PUT" : "POST", body);
            toast.success(
                resources[kind].title + (item ? " updated." : " created."),
            );
            refresh();
            close();
        } catch (reason) {
            if (!(reason instanceof ApiError) || reason.status >= 500) {
                setUncertain(true);
                refresh();
                setError(
                    reason instanceof ApiError
                        ? reason.message
                        : "Could not confirm the change. Check the network list before submitting again.",
                );
            } else setError(reason.message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Dialog
            title={title}
            icon={
                item
                    ? undefined
                    : allocations
                      ? Cable
                      : bridge
                        ? Network
                        : Waypoints
            }
            onClose={() => {
                if (!busy) close();
            }}
        >
            <form
                className="network-create"
                onSubmit={submit}
                autoComplete="off"
            >
                <div className="network-fields">
                    {allocations && (
                        <p className="muted">
                            Use an IP configured on this host. Adding a range
                            creates a port pool. Use IP aliases to display a
                            different public address.
                        </p>
                    )}
                    <fieldset disabled={busy || uncertain}>
                        <Label>
                            {allocations ? "Pool name" : "Name"}
                            <Input
                                required={!allocations}
                                autoFocus={!item && !allocations}
                                name="name"
                                readOnly={!!item}
                                defaultValue={item?.name ?? ""}
                                maxLength={bridge ? 15 : 48}
                                pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]*"
                                title="Start with a letter or digit. Letters, digits, hyphens and underscores are allowed."
                                placeholder={
                                    allocations
                                        ? "Automatic"
                                        : bridge
                                          ? "tenantbr0"
                                          : kind === "ip-pools"
                                            ? "guest-v6"
                                            : "shared-tcp"
                                }
                            />
                        </Label>
                        {bridge ? (
                            <BridgeFields
                                item={
                                    item && "owned" in item ? item : undefined
                                }
                            />
                        ) : (
                            <PoolFields
                                base={base}
                                kind={kind}
                                bridges={bridges}
                                item={
                                    item && !("owned" in item)
                                        ? item
                                        : undefined
                                }
                            />
                        )}
                    </fieldset>
                </div>
                {blocked && (
                    <p className="muted">
                        An active vNode bridge is required. Create a network
                        first.
                    </p>
                )}
                {error && <ErrorNotice message={error} />}
                <div className="dialog-actions">
                    <Button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={close}
                    >
                        {uncertain ? "Close" : "Cancel"}
                    </Button>
                    {!uncertain && (
                        <Button type="submit" disabled={busy || blocked}>
                            {busy && <LoaderCircle className="spin" />}
                            {item ? "Save changes" : title}
                        </Button>
                    )}
                </div>
            </form>
        </Dialog>
    );
}

export function NetworkActions({ base, bridges, refresh }: Target) {
    const { access } = useAuth();
    const [view, setView] = useState<NetworkResource | "reconcile" | null>(
        null,
    );
    const available = (Object.keys(resources) as NetworkResource[]).filter(
        (key) => allowed(access, resources[key].bit),
    );
    const close = () => setView(null);
    const reconcile = allowed(access, 94);
    if (!available.length && !reconcile) return null;
    return (
        <>
            <div className="network-actions">
                {reconcile && (
                    <Button
                        className="secondary"
                        onClick={() => setView("reconcile")}
                    >
                        <RefreshCcw />
                        Reconcile
                    </Button>
                )}
                {available.length > 0 && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button>
                                <Plus />
                                Create
                                <ChevronDown />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            onCloseAutoFocus={(event) => {
                                if (view) event.preventDefault();
                            }}
                        >
                            {available.map((key) => {
                                const item = resources[key];
                                return (
                                    <DropdownMenuItem
                                        key={key}
                                        onSelect={() => setView(key)}
                                    >
                                        <item.icon />
                                        {item.title}
                                    </DropdownMenuItem>
                                );
                            })}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
            <AnimatePresence>
                {view === "reconcile" && reconcile && (
                    <Confirm
                        key={view}
                        title="Reconcile networking?"
                        description="vNode will reapply pending changes to bridges, interfaces and port forwards. Existing connections may be interrupted."
                        action="Reconcile"
                        onClose={close}
                        onConfirm={async () => {
                            try {
                                await api(
                                    base + "/networking/reconcile",
                                    "POST",
                                );
                                toast.success(
                                    "Reconciliation pass finished. Check network states for remaining issues.",
                                );
                            } finally {
                                refresh();
                            }
                        }}
                    />
                )}
                {view && view !== "reconcile" && available.includes(view) && (
                    <NetworkEditor
                        key={view}
                        base={base}
                        kind={view}
                        bridges={bridges}
                        refresh={refresh}
                        close={close}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
