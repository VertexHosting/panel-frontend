import { useState } from "react";
import { api } from "@/lib/api";
import {
    hasBit,
    hasPermission,
    Permission,
    type Access,
} from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import type {
    Instance,
    InstanceListResponse,
} from "@/features/instances/instance";
import type { VNode } from "@/features/vnodes/vnode";

async function loadInstances(path: string) {
    const page = await api<InstanceListResponse>(path);
    return { rows: page.instances, next: page.next_cursor };
}

async function loadNodes(path: string) {
    const page = await api<{ vnodes: VNode[]; next_cursor: string | null }>(
        path,
    );
    return { rows: page.vnodes, next: page.next_cursor };
}

// Keep the first page searchable while the user asks for more. A panel
// with thousands of guests shouldn't download its whole inventory on ⌘K.
function useSearchPages<T extends { id: string }>(
    label: string,
    path: string | null,
    load: (path: string) => Promise<{ rows: T[]; next: string | null }>,
) {
    const first = useApiData(path, load);
    const [more, setMore] = useState<T[]>([]);
    const [next, setNext] = useState<string | null>();
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const cursor = next === undefined ? first.data?.next : next;

    async function loadMore() {
        if (!path || loading) return;
        if (first.error) return first.refresh();
        if (!cursor) return;
        setLoading(true);
        setFailed(false);
        try {
            const query = new URLSearchParams({ before: cursor });
            const page = await load(
                path + (path.includes("?") ? "&" : "?") + query,
            );
            setMore((rows) => [...rows, ...page.rows]);
            setNext(page.next === cursor ? null : page.next);
        } catch {
            setFailed(true);
        } finally {
            setLoading(false);
        }
    }

    return {
        label,
        rows: path && first.data ? [...first.data.rows, ...more] : [],
        loading: !!path && (first.loading || loading),
        failed: !!path && (!!first.error || failed),
        hasMore: !!path && !!cursor,
        loadMore,
    };
}

export type InstanceTarget = { row: Instance; admin: boolean };

export function useCommandResources(access: Access, adminFirst: boolean) {
    const admin = hasPermission(access, Permission.AdminAccess);
    const personal = hasBit(
        BigInt(access.effective_instance_permissions ?? "0"),
        Permission.InstancesView,
    );
    const own = useSearchPages(
        "own & shared instances",
        personal ? "/me/instances" : null,
        loadInstances,
    );
    const all = useSearchPages(
        "admin instances",
        admin && hasPermission(access, Permission.InstancesView)
            ? "/instances"
            : null,
        loadInstances,
    );
    const nodes = useSearchPages(
        "vNodes",
        admin && hasPermission(access, Permission.VNodesView)
            ? "/vnodes?limit=100"
            : null,
        loadNodes,
    );

    // An instance can appear in both lists. Prefer the route the user is
    // working in, and keep the permission mask paired with that route.
    const targets: InstanceTarget[] = [];
    for (const isAdmin of [adminFirst, !adminFirst]) {
        for (const row of isAdmin ? all.rows : own.rows) {
            targets.push({ row, admin: isAdmin });
        }
    }
    const uniqueNodes = new Map(nodes.rows.map((node) => [node.id, node]));
    return {
        instances: targets,
        nodes: Array.from(uniqueNodes.values()),
        instanceSources: [own, all],
        nodeSource: nodes,
    };
}
