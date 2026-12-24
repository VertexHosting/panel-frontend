import { defaultFilter } from "cmdk";
import {
    BookOpen,
    Box,
    Copy,
    FilePenLine,
    Network,
    Paintbrush,
    Play,
    Puzzle,
    RotateCw,
    Server,
    Square,
    Star,
    type LucideIcon,
} from "lucide-react";
import { hasPermission, Permission, type Access } from "@/lib/permissions";
import type { Extension } from "@/features/extensions/registry";
import type { PowerAction } from "@/features/instances/power";
import { instanceAccess } from "@/features/instances/use-instance-access";
import { assignedTo } from "@/features/instances/instance";
import type { VNode } from "@/features/vnodes/vnode";
import type { Guide } from "@/features/help/topics";
import { helpPage, linksForSection, type Section } from "./links";
import type { InstanceTarget } from "./use-command-resources";

export const actions = [
    {
        id: "map",
        label: "Open network map",
        icon: Network,
        keywords: "topology bridges allocations networking",
    },
    {
        id: "start",
        label: "Start instance",
        icon: Play,
        keywords: "power on boot",
    },
    {
        id: "restart",
        label: "Restart instance",
        icon: RotateCw,
        keywords: "reboot",
    },
    {
        id: "stop",
        label: "Stop instance",
        icon: Square,
        keywords: "power off shutdown",
    },
    {
        id: "copy",
        label: "Copy instance ID",
        icon: Copy,
        keywords: "clipboard",
    },
] as const;
export type Action = (typeof actions)[number]["id"];
export type PowerRequest = InstanceTarget & { action: PowerAction };

type Command =
    | { type: "open"; href: string }
    | { type: "choose"; action: Action }
    | { type: "copy"; id: string }
    | { type: "power"; target: PowerRequest };

export type Result = {
    key: string;
    label: string;
    detail?: string;
    icon: LucideIcon;
    group: string;
    keywords?: string;
    command: Command;
};

export function canPower(
    access: Access,
    target: InstanceTarget,
    action: PowerAction,
) {
    const { row, admin } = target;
    if (!admin && (row.suspended || row.maintenance)) return false;
    if (row.suspended && action !== "stop") return false;
    const can = instanceAccess(access, admin, row.permissions);
    if (action !== "stop" && !can(Permission.InstancesStart)) return false;
    // Restart stops the guest first. We must be able to check if it's ephemeral.
    if (action === "restart" && !can(Permission.InstancesDetails)) return false;
    if (action !== "start" && !can(Permission.InstancesStop)) return false;
    return true;
}

function pages(
    access: Access,
    extensions: Extension[],
    section: Section,
): Result[] {
    const results: Result[] = [];
    const sections: Section[] = ["Workspace", "Administration", "Account"];
    if (section !== "Help")
        sections.sort((a, b) => Number(b === section) - Number(a === section));
    for (const area of sections) {
        for (const item of linksForSection(area, access, extensions)) {
            results.push({
                key: item.href,
                label:
                    item.label === "Overview" ? area + " overview" : item.label,
                icon: item.icon,
                group: "Pages",
                detail: area,
                keywords: item.group,
                command: { type: "open", href: item.href },
            });
        }
    }
    results.push({
        ...helpPage,
        key: helpPage.href,
        group: "Pages",
        keywords: "guides documentation",
        command: { type: "open", href: helpPage.href },
    });

    const editors = [
        {
            path: "/admin/blueprints",
            label: "Blueprint editor",
            icon: FilePenLine,
            permission: Permission.BlueprintsUpload,
        },
        {
            path: "/admin/extensions",
            label: "Extension editor",
            icon: Puzzle,
            permission: Permission.ExtensionsInstall,
        },
        {
            path: "/admin/config",
            label: "Theme editor",
            icon: Paintbrush,
            permission: Permission.ThemesImport,
        },
    ];
    for (const editor of editors) {
        if (!results.some((page) => page.key === editor.path)) continue;
        if (!hasPermission(access, editor.permission)) continue;
        if (
            editor.path === "/admin/config" &&
            !hasPermission(access, Permission.ThemesView)
        )
            continue;
        const href = editor.path + "/editor";
        results.push({
            key: href,
            label: editor.label,
            icon: editor.icon,
            group: "Editors",
            keywords: "new create build",
            command: { type: "open", href },
        });
    }
    return results;
}

export function instanceDetail({ row, admin }: InstanceTarget) {
    const owner = admin ? assignedTo(row) : row.workspace_name || "Personal";
    return [admin && "Admin", owner, "#" + row.id].filter(Boolean).join(" · ");
}

export function commandResults(
    access: Access,
    extensions: Extension[],
    section: Section,
    instances: InstanceTarget[],
    nodes: VNode[],
    guides: Guide[],
    action: Action | null,
) {
    const results: Result[] = [];
    const canMap =
        nodes.length > 0 && hasPermission(access, Permission.VNodesNetworking);
    if (!action) {
        for (const item of actions) {
            const id = item.id;
            if (id === "map" && !canMap) continue;
            if (id === "copy" && !instances.length) continue;
            if (
                id !== "copy" &&
                id !== "map" &&
                !instances.some((target) => canPower(access, target, id))
            )
                continue;
            results.push({
                ...item,
                key: "action:" + id,
                group: "Quick actions",
                command: { type: "choose", action: id },
            });
        }
        results.push(...pages(access, extensions, section));
    }

    if (action !== "map") {
        // A shared and an admin route can give different grants for the same guest.
        const seen = new Set<string>();
        for (const target of instances) {
            const { row, admin } = target;
            if (seen.has(row.id)) continue;
            let command: Command;
            if (!action) {
                const href =
                    (admin ? "/admin/instances/" : "/instances/") +
                    encodeURIComponent(row.id);
                command = { type: "open", href };
            } else if (action === "copy") {
                command = { type: "copy", id: row.id };
            } else {
                if (!canPower(access, target, action)) continue;
                command = { type: "power", target: { ...target, action } };
            }
            seen.add(row.id);
            results.push({
                key: "instance:" + row.id,
                label: row.name,
                detail: instanceDetail(target),
                icon: row.is_favorite ? Star : Box,
                keywords: [
                    row.admin?.label,
                    row.admin?.username,
                    row.kind,
                    row.id,
                ].join(" "),
                group: row.is_favorite ? "Favorites" : "Instances",
                command,
            });
        }
    }
    if (!action || (action === "map" && canMap)) {
        for (const node of nodes) {
            const href = "/admin/vnodes/" + encodeURIComponent(node.id);
            results.push({
                key: "node:" + node.id,
                label: node.label,
                detail: "#" + node.id,
                group: "vNodes",
                icon: Server,
                keywords: "vnode server " + node.id,
                command: {
                    type: "open",
                    href: action ? href + "?view=network-map" : href,
                },
            });
        }
    }
    if (!action) {
        for (const guide of guides) {
            const href = "/help/" + guide.slug;
            results.push({
                key: href,
                label: guide.title,
                detail: guide.topic,
                keywords: guide.keywords,
                icon: BookOpen,
                group: "Guides",
                command: { type: "open", href },
            });
        }
    }
    return results;
}

// Rank before rendering so cmdk only has to mount the visible rows.
export function searchCommands(results: Result[], query: string) {
    const term = query.trim().toLowerCase();
    if (!term) {
        const favorites: Result[] = [];
        const others: Result[] = [];
        for (const item of results) {
            if (item.group === "Guides") continue;
            if (item.group !== "Favorites") others.push(item);
            else if (favorites.length < 3) favorites.push(item);
            else others.push({ ...item, group: "Instances" });
        }
        return [...favorites, ...others];
    }

    const matches: { item: Result; score: number }[] = [];
    for (const item of results) {
        const label = item.label.toLowerCase();
        const context = [item.detail, item.keywords, item.group]
            .join(" ")
            .toLowerCase();
        let score = 0;
        if (
            label === term ||
            item.key === "instance:" + term ||
            item.key === "node:" + term
        )
            score = 4;
        else if (label.startsWith(term + " ")) score = 3.5;
        else if (label.startsWith(term)) score = 3;
        else if (label.includes(term)) score = 2;
        else if (context.includes(term)) score = 1.5;
        else if (
            term.includes(" ") &&
            term
                .split(/\s+/)
                .every((word) => label.includes(word) || context.includes(word))
        )
            score = 1;
        else score = defaultFilter(item.label, term);
        if (score > 0.02) matches.push({ item, score });
    }
    matches.sort((a, b) => b.score - a.score);
    return matches.map((match) => match.item);
}
