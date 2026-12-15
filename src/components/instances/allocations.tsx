"use client";

import { useState } from "react";
import { ArrowUpRight, Copy, Ellipsis, Pencil, Unlink } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { useTelemetry, type PortPool } from "@/lib/node-telemetry";
import {
    publicAddress,
    compatible,
    endpoint,
    ipv6First,
    numbers,
    type Assignment,
    type Claim,
    type Guest,
    type GuestNetwork,
} from "@/lib/allocations";
import { field } from "@/lib/instances";
import { Confirm, Dialog, ErrorNotice, Skeleton } from "../common";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";
import { Form } from "./forms";
import "../allocations.css";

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
    const result = useTelemetry<GuestNetwork>(
        base + "/networking",
        30000,
        true,
    );
    if (result.error)
        return <ErrorNotice message={result.error} retry={result.refresh} />;
    if (!result.data) return <Skeleton />;
    const ports = result.data.ports.filter((item) => item.port);
    return (
        <section className="guest-card overview-addresses">
            <div className="guest-bar">
                <h2>Connection</h2>
                <Button className="text-button" onClick={open}>
                    {ports.length > 2
                        ? "View all (" + ports.length + ")"
                        : "Networking"}
                    <ArrowUpRight />
                </Button>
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

type Actions = { close: () => void; refresh: () => void };

export function RenameAllocation({
    claim,
    close,
    refresh,
}: Actions & { claim: Claim }) {
    const { guest, assignment } = claim;
    const { name, display_name, port } = assignment;
    if (!port) return null;
    return (
        <Form
            title="Rename allocation"
            action="Save"
            onClose={close}
            submit={async (form) => {
                await api(
                    "/instances/" + guest.id + "/allocation-name",
                    "PUT",
                    {
                        name,
                        display_name: field(form, "display_name"),
                    },
                );
                toast.success("Allocation name updated");
                refresh();
            }}
        >
            <div>
                <strong>{endpoint(publicAddress(port), port.public)}</strong>
                <small>
                    {guest.name} · {port.protocol.toUpperCase()}
                </small>
            </div>
            <Label>
                Display name
                <Input
                    autoFocus
                    maxLength={64}
                    name="display_name"
                    defaultValue={display_name ?? name}
                    placeholder={name}
                />
                <small>
                    Leave blank to restore “{name}”. The application keeps its
                    existing environment variables.
                </small>
            </Label>
        </Form>
    );
}

export function ReleaseAllocation({
    claim,
    close,
    refresh,
}: Actions & { claim: Claim }) {
    const {
        guest,
        assignment: { port, name, display_name },
    } = claim;
    if (!port) return null;
    const address = endpoint(publicAddress(port), port.public);
    return (
        <Confirm
            title={"Release " + address + "?"}
            description={
                "This removes the entire " +
                port.protocol.toUpperCase() +
                " forward from " +
                guest.name +
                " and disconnects clients."
            }
            action="Release"
            confirmation={display_name ?? name}
            onClose={close}
            onConfirm={async () => {
                try {
                    await api(
                        "/instances/" +
                            guest.id +
                            "/networking/ports/" +
                            encodeURIComponent(name),
                        "DELETE",
                    );
                    toast.success("Allocation released");
                } finally {
                    refresh();
                }
            }}
        />
    );
}

export function AssignAllocation({
    guests,
    pools,
    fixedPort,
    close,
    refresh,
}: Actions & {
    guests: Guest[];
    pools: PortPool[];
    fixedPort?: number;
}) {
    const [name, setName] = useState("");
    const [choice, setChoice] = useState(0);
    const pool = pools.find((p) => p.name === name) ?? pools[0];
    const ports = [...numbers(pool.available)];
    const port = fixedPort ?? (ports.includes(choice) ? choice : ports[0]);
    const targets = guests.flatMap((guest) =>
        (guest.networking?.interfaces ?? [])
            .filter((nic) => compatible(nic, pool))
            .map((nic) => ({ guest, nic })),
    );
    const [target, setTarget] = useState("");
    const selected =
        !target && targets.length === 1
            ? targets[0]
            : targets.find(
                  ({ guest, nic }) => guest.id + "/" + nic.name === target,
              );
    const address = endpoint(publicAddress(pool), port);
    return (
        <Form
            title="Assign allocation"
            action="Assign and publish"
            onClose={close}
            disabled={!selected || !port}
            submit={async (form) => {
                if (!selected) return;
                try {
                    await api(
                        "/instances/" + selected.guest.id + "/networking/ports",
                        "POST",
                        {
                            name: field(form, "name"),
                            pool: pool.name,
                            protocol: pool.protocol,
                            interface: selected.nic.name,
                            guest_port: Number(form.get("guest_port")),
                            public_port: port,
                        },
                    );
                    toast.success("Assigned " + address);
                } finally {
                    refresh();
                }
            }}
        >
            {!fixedPort ? (
                <div className="guest-grid">
                    <Label>
                        Address
                        <NativeSelect
                            value={pool.name}
                            onChange={(event) => {
                                setName(event.target.value);
                                setChoice(0);
                                setTarget("");
                            }}
                        >
                            {pools.map((p) => (
                                <option key={p.name} value={p.name}>
                                    {publicAddress(p)} ·{" "}
                                    {p.protocol.toUpperCase()} · {p.name}
                                </option>
                            ))}
                        </NativeSelect>
                    </Label>
                    <Label>
                        Free port
                        <NativeSelect
                            value={port}
                            onChange={(event) =>
                                setChoice(Number(event.target.value))
                            }
                        >
                            {ports.map((n) => (
                                <option key={n}>{n}</option>
                            ))}
                        </NativeSelect>
                    </Label>
                </div>
            ) : (
                <div className="allocation-preview">
                    <strong>{address}</strong>
                    <small>
                        {pool.protocol.toUpperCase()} · {pool.name} ·{" "}
                        {pool.network}
                    </small>
                </div>
            )}
            {!targets.length ? (
                <p className="muted">
                    No instance has a matching static{" "}
                    {pool.listen_address.includes(":") ? "IPv6" : "IPv4"}{" "}
                    address on {pool.network}.
                </p>
            ) : (
                <>
                    <Label>
                        Instance and interface
                        <NativeSelect
                            required
                            value={
                                selected
                                    ? selected.guest.id +
                                      "/" +
                                      selected.nic.name
                                    : ""
                            }
                            onChange={(event) => setTarget(event.target.value)}
                        >
                            <option value="">Choose an instance</option>
                            {targets.map(({ guest, nic }) => (
                                <option
                                    key={guest.id + "/" + nic.name}
                                    value={guest.id + "/" + nic.name}
                                >
                                    {guest.name} · {nic.name} ·{" "}
                                    {
                                        nic.addresses.find(
                                            (a) =>
                                                a.address.includes(":") ===
                                                pool.listen_address.includes(
                                                    ":",
                                                ),
                                        )?.address
                                    }
                                </option>
                            ))}
                        </NativeSelect>
                    </Label>
                    <div className="guest-grid" key={address + pool.protocol}>
                        <Label>
                            Name
                            <Input
                                name="name"
                                required
                                maxLength={48}
                                pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]*"
                                defaultValue={pool.protocol + "-" + port}
                            />
                        </Label>
                        <Label>
                            Guest port
                            <Input
                                name="guest_port"
                                type="number"
                                required
                                min={1}
                                max={65535}
                                defaultValue={port}
                            />
                        </Label>
                    </div>
                    <small>
                        Use the port your application listens on inside the
                        instance.
                    </small>
                </>
            )}
        </Form>
    );
}

export function PickAllocation({
    base,
    guest,
    close,
    refresh,
}: Actions & { base: string; guest: Guest }) {
    const {
        data,
        error,
        refresh: retry,
    } = useData<PortPool[]>(base + "/port-pools");
    const pools = (data ?? [])
        .filter(
            (pool) =>
                pool.available_count > 0 &&
                guest.networking?.interfaces.some((nic) =>
                    compatible(nic, pool),
                ),
        )
        .sort(ipv6First);
    if (!pools.length)
        return (
            <Dialog title="Assign allocation" onClose={close}>
                {error ? (
                    <ErrorNotice message={error} retry={retry} />
                ) : !data ? (
                    <Skeleton />
                ) : (
                    <p className="muted">
                        No free ports match this instance. Add allocations on
                        the vNode or use manual forwarding.
                    </p>
                )}
            </Dialog>
        );
    return (
        <AssignAllocation
            guests={[guest]}
            pools={pools}
            close={close}
            refresh={refresh}
        />
    );
}
