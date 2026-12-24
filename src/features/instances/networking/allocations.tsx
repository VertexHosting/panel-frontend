"use client";

import { ArrowUpRight, Copy, Ellipsis, Pencil, Unlink } from "lucide-react";
import { toast } from "sonner";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
    publicAddress,
    endpoint,
    type Assignment,
    type GuestNetwork,
} from "@/features/allocations/allocations";

import "@/features/allocations/allocations.css";

export function CopyAddress({ address }: { address: string }) {
    return (
        <Button
            type="button"
            className="allocation-copy"
            variant="ghost"
            title="Copy address"
            aria-label={"Copy " + address}
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(address);
                    toast.success("Address copied");
                } catch {
                    toast.error("Select and copy the address manually.");
                }
            }}
        >
            <code>{address}</code>
            <Copy size={14} />
        </Button>
    );
}

export function ConnectionAddresses({
    base,
    open,
}: {
    base: string;
    open: () => void;
}) {
    const result = usePolledApiData<GuestNetwork>(
        base + "/networking",
        30000,
        true,
    );
    if (result.error)
        return <ErrorNotice message={result.error} retry={result.refresh} />;
    if (!result.data) return <Skeleton />;
    const ports = result.data.ports.filter((item) => item.port);
    return (
        <section className="guest-stack overview-addresses">
            <div className="guest-bar">
                <h2>Connection</h2>
                {ports.length > 2 && (
                    <Button className="text-button" onClick={open}>
                        View all ({ports.length}) <ArrowUpRight />
                    </Button>
                )}
            </div>
            {!ports.length && (
                <span className="muted">No public ports assigned</span>
            )}
            {ports.slice(0, 2).map(
                ({ name, display_name, state, port }) =>
                    port && (
                        <div key={name}>
                            <small>
                                {display_name ?? name} ·{" "}
                                {port.protocol.toUpperCase()}
                                {state !== "applied" && " · " + state}
                            </small>
                            <CopyAddress
                                address={endpoint(
                                    publicAddress(port),
                                    port.public,
                                )}
                            />
                        </div>
                    ),
            )}
        </section>
    );
}

export function AllocationMenu({
    label,
    disabled = false,
    rename,
    release,
}: {
    label: string;
    disabled?: boolean;
    rename: () => void;
    release: () => void;
}) {
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button
                    className="icon-button"
                    aria-label={"Actions for " + label}
                    title="Allocation actions"
                    disabled={disabled}
                >
                    <Ellipsis />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                className="menu-content"
                align="end"
                sideOffset={5}
            >
                <DropdownMenuItem
                    className="menu-item"
                    disabled={disabled}
                    onSelect={rename}
                >
                    <Pencil /> Rename
                </DropdownMenuItem>
                <DropdownMenuItem
                    className="menu-item destructive"
                    disabled={disabled}
                    onSelect={release}
                >
                    <Unlink /> Release
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function AllocationRow({
    item,
    admin,
    actions,
}: {
    item: Assignment;
    admin: boolean;
    actions?: {
        rename: (item: Assignment) => void;
        release: (item: Assignment) => void;
    };
}) {
    const { name, display_name, port, state } = item;
    return (
        <article data-vp="allocation" className="guest-allocation">
            <div className="allocation-identity">
                <strong>{display_name ?? name}</strong>
                <small data-applied={state === "applied"}>
                    {port && port.protocol.toUpperCase() + " · "}
                    {state}
                </small>
            </div>
            {port && (
                <>
                    <div>
                        <small>Public address</small>
                        <CopyAddress
                            address={endpoint(publicAddress(port), port.public)}
                        />
                    </div>
                    <div>
                        <small>Guest destination</small>
                        <code>{endpoint(port.target_address, port.guest)}</code>
                    </div>
                </>
            )}
            {actions && port && (
                <AllocationMenu
                    label={display_name ?? name}
                    rename={() => actions.rename(item)}
                    release={() => actions.release(item)}
                />
            )}
            {admin && port && (
                <details>
                    <summary>Forwarding details</summary>
                    <dl>
                        <div>
                            <dt>Listen address</dt>
                            <dd>
                                {endpoint(port.listen_address, port.public)}
                            </dd>
                        </div>
                        <div>
                            <dt>Bridge</dt>
                            <dd>{item.network}</dd>
                        </div>
                        <div>
                            <dt>Port pool</dt>
                            <dd>{port.pool ?? "Direct"}</dd>
                        </div>
                        {display_name && (
                            <div>
                                <dt>Identifier</dt>
                                <dd>{name}</dd>
                            </div>
                        )}
                    </dl>
                </details>
            )}
        </article>
    );
}
