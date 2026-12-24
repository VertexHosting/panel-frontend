"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "motion/react";
import { Plus } from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/feedback";
import { useAuth } from "@/features/auth/session";
import {
    isManagedBridge,
    type Bridge,
    type PortPool,
} from "@/features/vnodes/networking/network";
import {
    AllocationMenu,
    CopyAddress,
} from "@/features/instances/networking/allocations";
import {
    AssignAllocation,
    ReleaseAllocation,
    RenameAllocation,
} from "@/features/instances/networking/allocation-dialogs";
import { NetworkInspector } from "@/features/vnodes/networking/networks";
import { NetworkEditor } from "@/features/vnodes/networking/network-actions";
import {
    endpoint,
    listAllocations,
    type Allocation,
    type Claim,
    type Guest,
} from "./allocations";
import { AllocationAliases } from "./allocation-aliases";

type Action =
    | { kind: "create" }
    | { kind: "aliases" }
    | { kind: "inspect"; name: string }
    | { kind: "assign"; pool: PortPool; port: number }
    | { kind: "rename"; claim: Claim }
    | { kind: "release"; claim: Claim };
const pageSize = 25;

export function NodeAllocations({
    base,
    networks,
    pools,
    guests,
    refresh,
    stale,
}: {
    base: string;
    networks: Bridge[] | null;
    pools: PortPool[] | null;
    guests: Guest[] | null;
    refresh: () => void;
    stale: boolean;
}) {
    const { access } = useAuth();
    const [action, setAction] = useState<Action>();
    const [filter, setFilter] = useState("All");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(0);
    const rows = useMemo(
        () => listAllocations(pools ?? [], guests ?? []),
        [pools, guests],
    );
    const count = (status: string) =>
        rows.filter((row) => row.status === status).length;
    const matches = rows.filter(
        (row) =>
            (filter === "All" || row.status === filter) &&
            [
                endpoint(row.ip, row.port),
                row.pool?.public_address,
                row.claim?.assignment.port?.public_address,
                row.protocol,
                row.pool?.name,
                row.pool?.network,
                row.claim?.guest.name,
                row.claim?.assignment.name,
                row.claim?.assignment.display_name,
            ]
                .join(" ")
                .toLowerCase()
                .includes(search.trim().toLowerCase()),
    );
    const current = Math.min(
        page,
        Math.max(Math.ceil(matches.length / pageSize) - 1, 0),
    );
    const offset = current * pageSize;
    const close = () => setAction(undefined);
    const manage = hasPermission(access, Permission.InstancesPorts);
    const missed = guests?.filter((g) => !g.networking) ?? [];
    if (!pools || !guests) return stale ? null : <Skeleton />;
    return (
        <section className="allocations">
            <div className="network-heading">
                <div>
                    <h3>Allocations</h3>
                    <small>
                        {count("Free")} free · {count("Assigned")} assigned ·{" "}
                        {count("Reserved")} reserved · {count("Unavailable")}{" "}
                        unavailable
                    </small>
                </div>
                <div className="network-actions">
                    {hasPermission(
                        access,
                        Permission.VNodesManageAllocationAliases,
                    ) && (
                        <Button
                            className="secondary"
                            onClick={() => setAction({ kind: "aliases" })}
                        >
                            IP aliases
                        </Button>
                    )}
                    {hasPermission(access, Permission.VNodesCreatePortPool) && (
                        <Button
                            disabled={!networks}
                            onClick={() => setAction({ kind: "create" })}
                        >
                            <Plus size={16} />
                            Add allocations
                        </Button>
                    )}
                </div>
            </div>
            {!!missed.length && (
                <p className="node-caution">
                    Couldn’t read networking for{" "}
                    {missed.map((g) => g.name).join(", ")}. Some assignments may
                    be missing.
                </p>
            )}
            {!rows.length ? (
                <p className="muted">
                    No allocations yet. Add a host IP and a port or range to
                    make it available to instances.
                </p>
            ) : (
                <>
                    <div className="node-filter">
                        <Input
                            placeholder="Search IP, port, pool or instance"
                            aria-label="Search allocations"
                            type="search"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(0);
                            }}
                        />
                        <NativeSelect
                            aria-label="Filter by status"
                            value={filter}
                            onChange={(e) => {
                                setFilter(e.target.value);
                                setPage(0);
                            }}
                        >
                            {[
                                "All",
                                "Free",
                                "Assigned",
                                "Reserved",
                                "Unavailable",
                            ].map((f) => (
                                <option key={f} value={f}>
                                    {f === "All" ? "All statuses" : f}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                    <div className="telemetry-table allocation-table">
                        <table aria-label="vNode allocations">
                            <thead>
                                <tr>
                                    <th scope="col">Address</th>
                                    <th scope="col">Pool</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Instance</th>
                                    {manage && (
                                        <th
                                            scope="col"
                                            className="allocation-actions"
                                        >
                                            <span className="sr-only">
                                                Actions
                                            </span>
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody>
                                {matches
                                    .slice(offset, offset + pageSize)
                                    .map((row) => (
                                        <AllocationRow
                                            key={
                                                row.protocol +
                                                endpoint(row.ip, row.port)
                                            }
                                            row={row}
                                            manage={manage}
                                            stale={stale}
                                            open={setAction}
                                        />
                                    ))}
                            </tbody>
                        </table>
                        {!matches.length && (
                            <p className="muted">No matching allocations</p>
                        )}
                    </div>
                    {matches.length > pageSize && (
                        <div className="allocation-pagination">
                            <small>
                                {offset + 1}–
                                {Math.min(offset + pageSize, matches.length)} of{" "}
                                {matches.length}
                            </small>
                            <div className="network-actions">
                                <Button
                                    className="secondary"
                                    disabled={!current}
                                    onClick={() => setPage(current - 1)}
                                >
                                    Previous
                                </Button>
                                <Button
                                    className="secondary"
                                    disabled={
                                        offset + pageSize >= matches.length
                                    }
                                    onClick={() => setPage(current + 1)}
                                >
                                    Next
                                </Button>
                            </div>
                        </div>
                    )}
                    {count("Unavailable") > 0 && (
                        <small>
                            Unavailable ports may be in use by the host or by
                            instances outside the panel.
                        </small>
                    )}
                </>
            )}
            <AnimatePresence>
                {action?.kind === "aliases" && (
                    <AllocationAliases
                        base={base}
                        addresses={rows.map((row) => row.ip)}
                        refresh={refresh}
                        close={close}
                    />
                )}
                {action?.kind === "inspect" && (
                    <NetworkInspector
                        base={base}
                        bridges={networks?.filter(isManagedBridge) ?? []}
                        refresh={refresh}
                        close={close}
                        selection={{ kind: "port-pools", name: action.name }}
                    />
                )}
                {action?.kind === "create" && (
                    <NetworkEditor
                        base={base}
                        kind="port-pools"
                        allocations
                        bridges={networks?.filter(isManagedBridge) ?? []}
                        refresh={refresh}
                        close={close}
                    />
                )}
                {action?.kind === "assign" && (
                    <AssignAllocation
                        guests={guests}
                        pools={[action.pool]}
                        fixedPort={action.port}
                        close={close}
                        refresh={refresh}
                    />
                )}
                {action?.kind === "rename" && (
                    <RenameAllocation
                        claim={action.claim}
                        close={close}
                        refresh={refresh}
                    />
                )}
                {action?.kind === "release" && (
                    <ReleaseAllocation
                        claim={action.claim}
                        close={close}
                        refresh={refresh}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}

function AllocationRow({
    row,
    manage,
    stale,
    open,
}: {
    row: Allocation;
    manage: boolean;
    stale: boolean;
    open: (action: Action) => void;
}) {
    const { ip, protocol, port, pool, status, claim } = row;
    const forward = claim?.assignment.port;
    const state =
        claim && claim.assignment.state !== "applied"
            ? claim.assignment.state
            : status;
    const alias = forward?.public_address ?? pool?.public_address;
    const name = forward ? forward.pool : pool?.name;
    const address = endpoint(alias ?? ip, port);
    const guestPort = forward
        ? forward.guest.start + port - forward.public.start
        : null;

    return (
        <tr>
            <th scope="row" className="allocation-address">
                {claim && (
                    <strong>
                        {claim.assignment.display_name ?? claim.assignment.name}
                    </strong>
                )}
                <div className="allocation-endpoint">
                    <CopyAddress address={address} />
                    <span>{protocol.toUpperCase()}</span>
                </div>
                {alias && alias !== ip && <small>Listens on {ip}</small>}
            </th>
            <td className="allocation-pool">
                <small className="allocation-label">Pool</small>
                {name ? (
                    <Button
                        variant="link"
                        className="network-link"
                        onClick={() => open({ kind: "inspect", name })}
                    >
                        {name}
                    </Button>
                ) : (
                    "Direct"
                )}
            </td>
            <td className="allocation-status">
                <span className="allocation-state" data-status={status}>
                    {state}
                </span>
            </td>
            <td className="allocation-instance">
                {claim ? (
                    <>
                        <small className="allocation-label">Instance</small>
                        <Link href={"/admin/instances/" + claim.guest.id}>
                            {claim.guest.name}
                        </Link>
                        {guestPort !== null && (
                            <small>Guest port {guestPort}</small>
                        )}
                    </>
                ) : (
                    <span className="allocation-unassigned">—</span>
                )}
            </td>
            {manage && (
                <td className="allocation-actions">
                    {status === "Free" && pool && (
                        <Button
                            className="secondary"
                            size="sm"
                            disabled={stale}
                            aria-label={
                                "Assign " +
                                protocol.toUpperCase() +
                                " " +
                                address
                            }
                            onClick={() => open({ kind: "assign", pool, port })}
                        >
                            Assign
                        </Button>
                    )}
                    {claim && (
                        <AllocationMenu
                            label={protocol.toUpperCase() + " " + address}
                            disabled={stale}
                            rename={() => open({ kind: "rename", claim })}
                            release={() => open({ kind: "release", claim })}
                        />
                    )}
                </td>
            )}
        </tr>
    );
}
