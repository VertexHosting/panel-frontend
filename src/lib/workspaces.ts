import type { Inventory, Instance } from "./instances";
import { api, type UserIdentity } from "./api";

export type Workspace = {
    id: string;
    name: string;
    owner: string;
    owner_name?: string;
    owner_profile_picture_url?: string | null;
    created_at?: string;
    is_owner: boolean;
    permissions: string;
};

export type Invitation = {
    id: string;
    workspace_id: string;
    name: string;
    owner: string;
    owner_name?: string;
    inviter: string;
    inviter_name?: string;
    permissions: string;
    expires_at: string;
};

export type Member = UserIdentity & {
    id: string;
    user_id: string;
    permissions: string;
    accepted_at: string | null;
    expires_at: string;
};

export type Override = {
    user_id: string;
    instance_id: string;
    allowed: string;
    denied: string;
};

export type Details = {
    workspace: Workspace;
    grantable: string;
    members: Member[];
    overrides: Override[];
};

export const inboxPath = "/me/workspace-invitations";
export const flag = (bit: number) => 1n << BigInt(bit);
export const has = (mask: string | bigint, bit: number) =>
    (BigInt(mask) & flag(bit)) !== 0n;
export const includes = (limit: string, mask: string) =>
    (BigInt(limit) & BigInt(mask)) === BigInt(mask);

export const groups = [
    {
        title: "Instances",
        items: [
            [112, "View instances"],
            [139, "Rename instances"],
            [137, "Read live metrics"],
            [134, "View networking"],
            [117, "Start"],
            [118, "Stop"],
            [178, "Force stop"],
            [121, "View installation output"],
            [122, "Reinstall instances"],
            [116, "Delete instances"],
        ],
    },
    {
        title: "Applications",
        items: [
            [128, "View apps and environment"],
            [129, "Manage applications"],
            [130, "Control processes"],
            [131, "Use application consoles"],
            [126, "View vNode Agent health"],
            [127, "Manage vNode Agent"],
        ],
    },
    {
        title: "Menus",
        items: [
            [140, "Use instance controls"],
            [141, "Manage instance menus"],
            [142, "Use application controls"],
            [143, "Manage application menus"],
        ],
    },
    {
        title: "Files and shell",
        items: [
            [132, "Read and download files"],
            [133, "Write and delete files"],
            [125, "Follow logs"],
            [123, "Run commands"],
            [124, "Open a root terminal"],
        ],
    },
    {
        title: "Backups",
        items: [
            [179, "View backups"],
            [180, "Create backups"],
            [181, "Download backups"],
            [182, "Restore backups"],
            [183, "Delete backups"],
        ],
    },
    {
        title: "Workspace",
        items: [
            [160, "Rename workspace"],
            [161, "View members"],
            [162, "Invite people and revoke invites"],
            [163, "Edit member permissions"],
            [165, "Edit instance overrides"],
            [164, "Remove members"],
        ],
    },
] as const;

export const permissions = groups.flatMap((g) => [...g.items]);
export function describe(mask: string) {
    return (
        permissions
            .filter(([bit]) => has(mask, bit))
            .map(([, label]) => label)
            .join(", ") || "No permissions"
    );
}

export function requires(bit: number): number[] {
    if (bit >= 160 && bit <= 165) return bit >= 162 ? [161] : [];
    if (bit === 112) return [];
    if (bit === 180 || bit === 181) return [112, 132, 179];
    if (bit === 182) return [112, 132, 133, 179];
    if (bit === 183) return [112, 179];
    const read =
        bit === 133
            ? 132
            : bit === 127
              ? 126
              : [129, 130, 131].includes(bit)
                ? 128
                : null;
    return read ? [112, read] : [112];
}

export async function visibleInstances(workspace?: string) {
    const query = new URLSearchParams();
    if (workspace) query.set("workspace_id", workspace);
    else query.set("personal", "true");
    const rows: Instance[] = [];
    for (;;) {
        const page = await api<Inventory>("/me/instances?" + query);
        rows.push(...page.instances);
        if (!page.next_cursor) return rows;
        query.set("before", page.next_cursor);
    }
}
