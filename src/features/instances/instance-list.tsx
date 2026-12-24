"use client";

import { useState } from "react";
import Link from "next/link";
import { Box, Monitor, Plus, ChevronRight, LockKeyhole } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { PageHeader } from "@/components/page-header";
import { Empty, Skeleton, ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreateInstance } from "@/features/instances/creation/create-instance";
import {
    type Instance,
    type InstanceListResponse,
    assignedTo,
} from "./instance";
import { useInstanceAccess } from "./use-instance-access";
import { canFavorite, FavoriteButton } from "./favorite";
import "./instances.css";

type ListOptions = {
    admin?: boolean;
    workspace?: string;
    node?: string;
    paused?: string | null;
};

function useInstanceList(path: string) {
    const [history, setHistory] = useState<string[]>([]);
    const before = history.at(-1);
    const list = useApiData<InstanceListResponse>(
        before ? path + "&before=" + before : path,
    );
    return { ...list, history, setHistory };
}

export function OverviewInstances() {
    const personal = useInstanceList("/me/instances?personal=true");
    const favorites = useInstanceList("/me/instances?favorites=true");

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
    const list = useInstanceList(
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
    list: ReturnType<typeof useInstanceList>;
    onFavorite: (instance: Instance) => Promise<void>;
}) {
    const can = useInstanceAccess(admin);
    const [create, setCreate] = useState(false);
    const [search, setSearch] = useState("");
    const { history, setHistory } = list;
    const items = list.data?.instances ?? [];
    if (favorites && !items.length && !history.length && !list.error)
        return null;
    const query = search.trim().toLowerCase();
    const filtered =
        items.length > 4
            ? items.filter((instance) =>
                  matchesSearch(instance, query, favorites),
              )
            : items;
    const next = list.data?.next_cursor;
    const actions = admin &&
        can(Permission.VNodesView) &&
        can(Permission.InstancesCreate) && (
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
                    description={emptyDescription(
                        { admin, workspace, paused },
                        favorites,
                    )}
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
                        {filtered.map((instance) => (
                            <InstanceCard
                                key={instance.id}
                                instance={instance}
                                admin={admin}
                                favorites={favorites}
                                onFavorite={onFavorite}
                            />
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

function matchesSearch(instance: Instance, query: string, favorites: boolean) {
    const fields = [
        instance.name,
        instance.id,
        instance.admin?.label,
        instance.admin?.username,
        instance.admin?.owner_name,
        instance.workspace_name ?? (favorites ? "Personal" : ""),
        instance.admin?.remote_id,
        instance.suspended ? "Suspended" : null,
    ];
    return fields.join(" ").toLowerCase().includes(query);
}

function emptyDescription(
    { admin, workspace, paused }: ListOptions,
    favorites: boolean,
) {
    if (favorites) return "Go back to the previous page.";
    if (admin && paused)
        return "New deployments are paused. You can still import existing instances.";
    if (admin) return "Create an instance or import one from a vNode.";
    if (workspace) return "You have no visible instances in this workspace.";
    return "Instances assigned directly to you will appear here.";
}

function InstanceCard({
    instance,
    admin,
    favorites,
    onFavorite,
}: {
    instance: Instance;
    admin: boolean;
    favorites: boolean;
    onFavorite: (instance: Instance) => Promise<void>;
}) {
    const kind =
        instance.kind === "virtual-machine"
            ? "Virtual machine"
            : instance.kind === "container"
              ? "Container"
              : "Instance";
    const description = [kind, instance.admin?.label];
    if (favorites) description.push(instance.workspace_name ?? "Personal");
    if (instance.suspended) description.push("Suspended");
    if (instance.maintenance) description.push("Maintenance");

    return (
        <motion.div
            layout="position"
            transition={{
                layout: { duration: 0.22, ease: "easeOut" },
            }}
            data-vp="instance-card"
            className="guest-item"
            data-kind={instance.kind}
            data-maintenance={instance.maintenance}
            data-suspended={instance.suspended}
        >
            <span className="guest-icon">
                {instance.suspended ? (
                    <LockKeyhole aria-hidden />
                ) : instance.kind === "virtual-machine" ? (
                    <Monitor />
                ) : (
                    <Box />
                )}
            </span>
            <span>
                <Link
                    className="instance-link"
                    href={(admin ? "/admin" : "") + "/instances/" + instance.id}
                >
                    <strong data-vp="instance-name">{instance.name}</strong>
                </Link>
                <small>{description.filter(Boolean).join(" · ")}</small>
            </span>
            {instance.admin && <small>{assignedTo(instance)}</small>}
            {canFavorite(instance) ? (
                <FavoriteButton
                    instance={instance}
                    onSaved={() => onFavorite(instance)}
                />
            ) : (
                <ChevronRight size={16} />
            )}
        </motion.div>
    );
}
