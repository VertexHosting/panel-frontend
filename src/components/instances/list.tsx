"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { Box, Monitor, Plus, ChevronRight, LockKeyhole } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { api, deploymentPause, type VNode } from "@/lib/api";
import { useData } from "@/lib/data";
import { locationPause, useLocations } from "@/lib/locations";
import { PlacementReview, type Placement } from "./placement";
import {
    type Instance,
    type Inventory,
    assignedTo,
    field,
    optional,
    useInstanceAccess,
} from "@/lib/instances";
import { PageHeader, Empty, Skeleton, ErrorNotice } from "../common";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";
import type { SavedBlueprint } from "../blueprint-library";
import { BlueprintInput, useBlueprint } from "./blueprint";
import { canFavorite, FavoriteButton } from "./favorite";
import { Form, InstanceName, Limits, Text, Toggle } from "./forms";
import { CreationNetworking, creationNetwork } from "./network";
import "./instances.css";

type ListOptions = {
    admin?: boolean;
    workspace?: string;
    node?: string;
    paused?: string | null;
};

function useInventory(path: string) {
    const [history, setHistory] = useState<string[]>([]);
    const before = history.at(-1);
    const list = useData<Inventory>(before ? path + "&before=" + before : path);
    return { ...list, history, setHistory };
}

export function OverviewInstances() {
    const personal = useInventory("/me/instances?personal=true");
    const favorites = useInventory("/me/instances?favorites=true");

    async function refresh(instance: Instance) {
        const lastOnPage =
            favorites.data?.instances.length === 1 &&
            favorites.data.instances[0].id === instance.id;
        const updates = [];
        if (!instance.workspace_id) updates.push(personal.refresh());
        if (lastOnPage && favorites.history.length) {
            favorites.setHistory((old) => old.slice(0, -1));
        } else {
            updates.push(favorites.refresh());
        }
        await Promise.all(updates);
    }

    return (
        <div className="overview-instances">
            <InstanceSection
                title="Personal instances"
                list={personal}
                onFavorite={refresh}
            />
            <InstanceSection
                title="Favorites"
                list={favorites}
                favorites
                onFavorite={refresh}
            />
        </div>
    );
}

export function InstanceList({
    admin = false,
    workspace,
    node,
    paused,
}: ListOptions) {
    const query = new URLSearchParams();
    if (workspace) query.set("workspace_id", workspace);
    if (node) query.set("vnode_id", node);
    const list = useInventory(
        (admin ? "/instances" : "/me/instances") + "?" + query,
    );
    return (
        <InstanceSection
            title={node ? "Managed instances" : "Instances"}
            admin={admin}
            workspace={workspace}
            node={node}
            paused={paused}
            list={list}
            onFavorite={list.refresh}
        />
    );
}

function InstanceSection({
    admin = false,
    workspace,
    node,
    paused,
    title,
    favorites = false,
    list,
    onFavorite,
}: ListOptions & {
    title: string;
    favorites?: boolean;
    list: ReturnType<typeof useInventory>;
    onFavorite: (instance: Instance) => Promise<void>;
}) {
    const can = useInstanceAccess(admin);
    const [create, setCreate] = useState(false);
    const [search, setSearch] = useState("");
    const { history, setHistory } = list;
    const items = list.data?.instances ?? [];
    if (favorites && !items.length && !history.length && !list.error)
        return null;
    const filtered =
        items.length > 4
            ? items.filter((i) =>
                  [
                      i.name,
                      i.id,
                      i.admin?.label,
                      i.admin?.username,
                      i.admin?.owner_name,
                      i.workspace_name ?? (favorites ? "Personal" : ""),
                      i.admin?.remote_id,
                      i.suspended ? "Suspended" : null,
                  ]
                      .join(" ")
                      .toLowerCase()
                      .includes(search.trim().toLowerCase()),
              )
            : items;
    const next = list.data?.next_cursor;
    const actions = admin && can(80) && can(113) && (
        <Button disabled={!!paused} onClick={() => setCreate(true)}>
            <Plus />
            Create instance
        </Button>
    );
    return (
        <section className="guest" aria-label={title}>
            {admin && !node ? (
                <PageHeader title={title} actions={actions} />
            ) : (
                <div className="guest-bar">
                    <h2>{title}</h2>
                    {actions}
                </div>
            )}
            {list.loading ? (
                <Skeleton />
            ) : list.error ? (
                <ErrorNotice message={list.error} retry={list.refresh} />
            ) : !items.length ? (
                <Empty
                    title={favorites ? "No more favorites" : "No instances"}
                    showIcon={false}
                    description={
                        favorites
                            ? "Go back to the previous page."
                            : admin
                              ? paused
                                  ? "New deployments are paused. You can still import existing instances."
                                  : "Create an instance or import one from a vNode."
                              : workspace
                                ? "You have no visible instances in this workspace."
                                : "Instances assigned directly to you will appear here."
                    }
                />
            ) : (
                <>
                    {items.length > 4 && (
                        <Input
                            placeholder="Find an instance on this page"
                            type="search"
                            aria-label={"Filter " + title.toLowerCase()}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    )}
                    {!filtered.length && (
                        <div className="instance-no-match" role="status">
                            No matching instances on this page.
                            <Button
                                className="text-button"
                                onClick={() => setSearch("")}
                            >
                                Clear filter
                            </Button>
                        </div>
                    )}
                    <div
                        data-vp="instance-list"
                        className="guest-list instance-list"
                    >
                        {filtered.map((i) => (
                            <motion.div
                                key={i.id}
                                layout="position"
                                transition={{
                                    layout: { duration: 0.22, ease: "easeOut" },
                                }}
                                data-vp="instance-card"
                                className="guest-item"
                                data-kind={i.kind}
                                data-maintenance={i.maintenance}
                                data-suspended={i.suspended}
                            >
                                <span className="guest-icon">
                                    {i.suspended ? (
                                        <LockKeyhole aria-hidden />
                                    ) : i.kind === "virtual-machine" ? (
                                        <Monitor />
                                    ) : (
                                        <Box />
                                    )}
                                </span>
                                <span>
                                    <Link
                                        className="instance-link"
                                        href={
                                            (admin ? "/admin" : "") +
                                            "/instances/" +
                                            i.id
                                        }
                                    >
                                        <strong data-vp="instance-name">
                                            {i.name}
                                        </strong>
                                    </Link>
                                    <small>
                                        {[
                                            i.kind === "virtual-machine"
                                                ? "Virtual machine"
                                                : i.kind === "container"
                                                  ? "Container"
                                                  : "Instance",
                                            i.admin?.label,
                                            favorites
                                                ? (i.workspace_name ??
                                                  "Personal")
                                                : null,
                                            i.suspended ? "Suspended" : null,
                                            i.maintenance
                                                ? "Maintenance"
                                                : null,
                                        ]
                                            .filter(Boolean)
                                            .join(" · ")}
                                    </small>
                                </span>
                                {i.admin && <small>{assignedTo(i)}</small>}
                                {canFavorite(i) ? (
                                    <FavoriteButton
                                        instance={i}
                                        onSaved={() => onFavorite(i)}
                                    />
                                ) : (
                                    <ChevronRight size={16} />
                                )}
                            </motion.div>
                        ))}
                    </div>
                </>
            )}
            {(!!history.length || next) && (
                <div className="guest-tools">
                    <Button
                        className="secondary"
                        disabled={!history.length}
                        onClick={() => {
                            setSearch("");
                            setHistory(history.slice(0, -1));
                        }}
                    >
                        Previous
                    </Button>
                    <Button
                        disabled={!next}
                        onClick={() => {
                            setSearch("");
                            if (next) setHistory([...history, next]);
                        }}
                    >
                        Next
                    </Button>
                </div>
            )}
            <AnimatePresence>
                {create && (
                    <CreateInstance
                        node={node}
                        onClose={() => setCreate(false)}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}

export function CreateInstance({
    node,
    initial,
    onClose,
}: {
    node?: string;
    initial?: SavedBlueprint;
    onClose: () => void;
}) {
    const router = useRouter();
    const can = useInstanceAccess(true);
    const [cursors, setCursors] = useState<string[]>([]);
    const nodes = useData<{ vnodes: VNode[]; next_cursor: string | null }>(
        node
            ? null
            : "/vnodes?limit=100" +
                  (cursors.length
                      ? "&before=" + cursors[cursors.length - 1]
                      : ""),
    );
    const [selected, setSelected] = useState(node ?? "");
    const allowLocation = !node && can(64) && can(88);
    const locations = useLocations(allowLocation);
    const location =
        allowLocation && selected.startsWith("location:")
            ? selected.slice(9)
            : undefined;
    const [review, setReview] = useState<{
        key: string;
        proposal: Placement;
    }>();
    const base = "/vnodes/" + selected;
    const blueprint = useBlueprint(initial);
    const env = blueprint.preview?.environment;
    const source = blueprint.preview
        ? (blueprint.saved?.id ?? blueprint.file?.name)
        : "manual";
    return (
        <Form
            title="Create instance"
            icon={Box}
            action={
                location
                    ? review
                        ? "Confirm and create"
                        : "Review placement"
                    : "Create instance"
            }
            onChange={() => setReview(undefined)}
            disabled={blueprint.blocked}
            wide
            onClose={onClose}
            submit={async (data) => {
                const settings = {
                    location_id: location,
                    name: field(data, "name"),
                    description: optional(data, "description"),
                    kind: field(data, "kind"),
                    image: field(data, "image"),
                    architecture: optional(data, "architecture"),
                    cpu: Number(data.get("cpu")),
                    memory_mib: Number(data.get("memory_mib")),
                    disk_mib: Number(data.get("disk_mib")),
                    start: blueprint.active || !!data.get("start"),
                    networking: creationNetwork(data),
                };
                const key = JSON.stringify([settings, source]);
                if (location && review?.key !== key) {
                    setReview(undefined);
                    const proposal = await api<Placement>(
                        "/instances/placement",
                        "POST",
                        settings,
                    );
                    setReview({ key, proposal });
                    return false as const;
                }
                const confirmed =
                    location && review
                        ? {
                              ...settings,
                              expected_vnode_id: review.proposal.vnode_id,
                              networking: review.proposal.networking,
                          }
                        : settings;
                setReview(undefined);
                const instance = await api<Instance>(
                    location ? "/instances" : base + "/instances",
                    "POST",
                    blueprint.payload(data, confirmed),
                );
                router.push("/admin/instances/" + instance.id);
            }}
        >
            {!node && (
                <Label>
                    {allowLocation ? "Placement" : "vNode"}
                    <NativeSelect
                        required
                        value={selected}
                        onChange={(e) => setSelected(e.target.value)}
                    >
                        <option value="">
                            {allowLocation
                                ? "Select a location or vNode"
                                : "Select a vNode"}
                        </option>
                        {allowLocation &&
                            !!locations.data?.locations.length && (
                                <optgroup label="Automatic by location">
                                    {locations.data.locations.map(
                                        (location) => {
                                            const reason =
                                                locationPause(location);
                                            return (
                                                <option
                                                    key={location.id}
                                                    disabled={!!reason}
                                                    value={
                                                        "location:" +
                                                        location.id
                                                    }
                                                >
                                                    {location.label} ·{" "}
                                                    {reason ?? "Automatic"}
                                                </option>
                                            );
                                        },
                                    )}
                                </optgroup>
                            )}
                        <optgroup label="Specific vNode">
                            {nodes.data?.vnodes.map((node) => {
                                const reason = deploymentPause(node);
                                return (
                                    <option
                                        key={node.id}
                                        value={node.id}
                                        disabled={!!reason}
                                    >
                                        {node.label}
                                        {reason && " · " + reason}
                                    </option>
                                );
                            })}
                        </optgroup>
                    </NativeSelect>
                    {location && (
                        <small>
                            vPanel picks the lowest-load vNode that fits your
                            limits and networking in this location.
                        </small>
                    )}
                </Label>
            )}
            {allowLocation && locations.error && (
                <ErrorNotice
                    message={locations.error}
                    retry={locations.refresh}
                />
            )}
            {!location && (cursors.length > 0 || nodes.data?.next_cursor) && (
                <div className="guest-tools">
                    <Button
                        type="button"
                        className="secondary"
                        disabled={!cursors.length}
                        onClick={() => {
                            setSelected("");
                            setCursors(cursors.slice(0, -1));
                        }}
                    >
                        Previous vNodes
                    </Button>
                    <Button
                        type="button"
                        className="secondary"
                        disabled={!nodes.data?.next_cursor}
                        onClick={() => {
                            setSelected("");
                            if (nodes.data?.next_cursor)
                                setCursors([
                                    ...cursors,
                                    nodes.data.next_cursor,
                                ]);
                        }}
                    >
                        More vNodes
                    </Button>
                </div>
            )}
            {nodes.error && (
                <ErrorNotice message={nodes.error} retry={nodes.refresh} />
            )}
            {can(122) && <BlueprintInput state={blueprint} />}
            <div className="guest-grid">
                <InstanceName />
                <Label>
                    Type
                    <NativeSelect
                        name="kind"
                        key={source}
                        defaultValue={env?.instance_type ?? "container"}
                    >
                        <option value="container">Container</option>
                        <option value="virtual-machine">Virtual machine</option>
                    </NativeSelect>
                </Label>
            </div>
            <Text
                name="description"
                label="Description"
                placeholder="Production API for the customer portal"
            />
            <div className="guest-grid">
                <Text
                    name="image"
                    label="Linux Containers image"
                    key={source}
                    value={env?.image ?? "debian/13"}
                    required
                />
                <Label>
                    Architecture
                    <NativeSelect
                        name="architecture"
                        key={source}
                        defaultValue={
                            env?.architecture === "any"
                                ? ""
                                : (env?.architecture ?? "")
                        }
                    >
                        <option value="">Host default</option>
                        {[
                            "x86_64",
                            "aarch64",
                            "i686",
                            "armv6l",
                            "armv7l",
                            "armv8l",
                            "ppc",
                            "ppc64",
                            "ppc64le",
                            "s390x",
                            "mips",
                            "mips64",
                            "riscv32",
                            "riscv64",
                            "loongarch64",
                        ].map((x) => (
                            <option key={x}>{x}</option>
                        ))}
                    </NativeSelect>
                </Label>
            </div>
            <Limits
                key={source}
                create
                requirements={blueprint.preview?.requirements}
            />
            <CreationNetworking
                key={selected}
                byLocation={!!location}
                node={!location && selected && can(80) && can(90) ? base : null}
                managed={can(135)}
                publish={can(90) && can(134) && can(136)}
                listeners={blueprint.preview?.network?.ports ?? []}
            />
            {!blueprint.active && (
                <Toggle name="start" label="Start after creation" initial />
            )}
            {location && review && (
                <PlacementReview
                    proposal={review.proposal}
                    onDiscard={() => setReview(undefined)}
                />
            )}
        </Form>
    );
}

export function ImportInstance({
    node,
    remote,
}: {
    node: string;
    remote: string;
}) {
    const [open, setOpen] = useState(false);
    const router = useRouter();
    return (
        <>
            <Button className="secondary" onClick={() => setOpen(true)}>
                Import into panel
            </Button>
            <AnimatePresence>
                {open && (
                    <Form
                        title="Import instance"
                        action="Import"
                        onClose={() => setOpen(false)}
                        submit={async (data) => {
                            const instance = await api<Instance>(
                                "/vnodes/" + node + "/instances/import",
                                "POST",
                                {
                                    remote_id: remote,
                                    name: field(data, "name"),
                                },
                            );
                            router.push("/admin/instances/" + instance.id);
                        }}
                    >
                        <InstanceName />
                        <small>
                            This registers {remote} as an unassigned instance.
                            The guest stays unchanged.
                        </small>
                    </Form>
                )}
            </AnimatePresence>
        </>
    );
}
