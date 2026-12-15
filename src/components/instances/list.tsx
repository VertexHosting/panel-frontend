"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Box, Monitor, Plus, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { api, type VNode } from "@/lib/api";
import { useData } from "@/lib/data";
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
import { Form, Limits, Text, Toggle } from "./forms";
import { CreationNetworking, creationNetwork } from "./network";
import "./instances.css";

export function InstanceList({
    admin = false,
    workspace,
    personal = false,
    node,
}: {
    admin?: boolean;
    workspace?: string;
    personal?: boolean;
    node?: string;
}) {
    const can = useInstanceAccess(admin);
    const [create, setCreate] = useState(false);
    const [search, setSearch] = useState("");
    const [history, setHistory] = useState<string[]>([]);
    const query = new URLSearchParams();
    if (workspace) query.set("workspace_id", workspace);
    if (personal) query.set("personal", "true");
    if (node) query.set("vnode_id", node);
    if (history.length) query.set("before", history[history.length - 1]);
    const list = useData<Inventory>(
        (admin ? "/instances" : "/me/instances") + "?" + query,
    );
    const items = list.data?.instances ?? [];
    const filtered =
        items.length > 4
            ? items.filter((i) =>
                  [
                      i.name,
                      i.id,
                      i.admin?.label,
                      i.admin?.username,
                      i.admin?.owner_name,
                      i.workspace_name,
                      i.admin?.remote_id,
                  ]
                      .join(" ")
                      .toLowerCase()
                      .includes(search.trim().toLowerCase()),
              )
            : items;
    const next = list.data?.next_cursor;
    const actions = admin && can(80) && can(113) && (
        <Button onClick={() => setCreate(true)}>
            <Plus />
            Create instance
        </Button>
    );
    return (
        <div className="guest">
            {admin && !node ? (
                <PageHeader title="Instances" actions={actions} />
            ) : (
                <div className="guest-bar">
                    <h2>
                        {node
                            ? "Managed instances"
                            : workspace
                              ? "Instances"
                              : "Personal instances"}
                    </h2>
                    {actions}
                </div>
            )}
            {list.loading ? (
                <Skeleton />
            ) : list.error ? (
                <ErrorNotice message={list.error} retry={list.refresh} />
            ) : !items.length ? (
                <Empty
                    title="No instances"
                    showIcon={false}
                    description={
                        admin
                            ? "Create an instance or import one from a vNode."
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
                            aria-label="Filter this page"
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
                            >
                                <span className="guest-icon">
                                    {i.kind === "virtual-machine" ? (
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
                                        onSaved={list.refresh}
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
        </div>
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
            action="Create instance"
            disabled={blueprint.blocked}
            wide
            onClose={onClose}
            submit={async (data) => {
                const instance = await api<Instance>(
                    base + "/instances",
                    "POST",
                    blueprint.payload(data, {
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
                    }),
                );
                router.push("/admin/instances/" + instance.id);
            }}
        >
            {!node && (
                <Label>
                    vNode
                    <NativeSelect
                        required
                        value={selected}
                        onChange={(e) => setSelected(e.target.value)}
                    >
                        <option value="">Select a vNode</option>
                        {nodes.data?.vnodes.map((n) => (
                            <option
                                key={n.id}
                                value={n.id}
                                disabled={n.maintenance_mode}
                            >
                                {n.label}
                                {n.maintenance_mode ? " · Maintenance" : ""}
                            </option>
                        ))}
                    </NativeSelect>
                </Label>
            )}
            {(cursors.length > 0 || nodes.data?.next_cursor) && (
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
                <Text name="name" label="Name" placeholder="api-01" required />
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
                node={selected && can(80) && can(90) ? base : null}
                managed={can(135)}
                publish={can(134) && can(136)}
                listeners={blueprint.preview?.network?.ports ?? []}
            />
            {!blueprint.active && (
                <Toggle name="start" label="Start after creation" initial />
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
                        submit={async () => {
                            const instance = await api<Instance>(
                                "/vnodes/" + node + "/instances/import",
                                "POST",
                                { remote_id: remote },
                            );
                            router.push("/admin/instances/" + instance.id);
                        }}
                    >
                        <p>
                            Register {remote} without changing the guest. It
                            will start unassigned.
                        </p>
                    </Form>
                )}
            </AnimatePresence>
        </>
    );
}
