"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { field } from "@/lib/form-data";
import { Confirm, Dialog } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormDialog } from "@/components/forms/form-dialog";
import type { PortPool } from "@/features/vnodes/networking/network";
import {
    publicAddress,
    compatible,
    endpoint,
    ipv6First,
    numbers,
    type Claim,
    type Guest,
} from "@/features/allocations/allocations";
import "@/features/allocations/allocations.css";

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
        <FormDialog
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
        </FormDialog>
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
        <FormDialog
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
        </FormDialog>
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
    } = useApiData<PortPool[]>(base + "/port-pools");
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
