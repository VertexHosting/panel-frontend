import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import type {
    InstanceListResponse,
    Instance,
} from "@/features/instances/instance";
import type { UserIdentity } from "@/features/users/user";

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

// Workspace bits are in a different mask from panel permissions.
export const WorkspacePermission = {
    Rename: 160,
    ViewMembers: 161,
    InviteMembers: 162,
    EditMembers: 163,
    RemoveMembers: 164,
    EditInstanceOverrides: 165,
} as const;

export const groups = [
    {
        title: "Instances",
        items: [
            [Permission.InstancesView, "View instances"],
            [Permission.InstancesRename, "Rename instances"],
            [Permission.InstancesStats, "Read live metrics"],
            [Permission.InstancesNetworking, "View networking"],
            [Permission.InstancesStart, "Start"],
            [Permission.InstancesStop, "Stop"],
            [Permission.InstancesForceStop, "Force stop"],
            [Permission.InstancesProvisioning, "View installation output"],
            [Permission.InstancesReinstall, "Reinstall instances"],
            [Permission.InstancesDelete, "Delete instances"],
        ],
    },
    {
        title: "Applications",
        items: [
            [Permission.InstancesAppsView, "View apps and environment"],
            [Permission.InstancesAppsManage, "Manage applications"],
            [Permission.InstancesAppsPower, "Control processes"],
            [Permission.InstancesAppsConsole, "Use application consoles"],
            [Permission.InstancesAgentView, "View vNode Agent health"],
            [Permission.InstancesAgentManage, "Manage vNode Agent"],
        ],
    },
    {
        title: "Menus",
        items: [
            [Permission.InstancesMenusUse, "Use instance controls"],
            [Permission.InstancesMenusManage, "Manage instance menus"],
            [Permission.InstancesAppMenusUse, "Use application controls"],
            [Permission.InstancesAppMenusManage, "Manage application menus"],
        ],
    },
    {
        title: "Files and shell",
        items: [
            [Permission.InstancesFilesRead, "Read and download files"],
            [Permission.InstancesFilesWrite, "Write and delete files"],
            [Permission.InstancesLogs, "Follow logs"],
            [Permission.InstancesExec, "Run commands"],
            [Permission.InstancesTerminal, "Open a root terminal"],
        ],
    },
    {
        title: "Backups",
        items: [
            [Permission.InstancesBackupsView, "View backups"],
            [Permission.InstancesBackupsCreate, "Create backups"],
            [Permission.InstancesBackupsDownload, "Download backups"],
            [Permission.InstancesBackupsRestore, "Restore backups"],
            [Permission.InstancesBackupsDelete, "Delete backups"],
        ],
    },
    {
        title: "Workspace",
        items: [
            [WorkspacePermission.Rename, "Rename workspace"],
            [WorkspacePermission.ViewMembers, "View members"],
            [
                WorkspacePermission.InviteMembers,
                "Invite people and revoke invites",
            ],
            [WorkspacePermission.EditMembers, "Edit member permissions"],
            [
                WorkspacePermission.EditInstanceOverrides,
                "Edit instance overrides",
            ],
            [WorkspacePermission.RemoveMembers, "Remove members"],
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

export function requiredPermissions(bit: number): number[] {
    const view = Permission.InstancesView;
    switch (bit) {
        case WorkspacePermission.Rename:
        case WorkspacePermission.ViewMembers:
        case view:
            return [];
        case WorkspacePermission.InviteMembers:
        case WorkspacePermission.EditMembers:
        case WorkspacePermission.RemoveMembers:
        case WorkspacePermission.EditInstanceOverrides:
            return [WorkspacePermission.ViewMembers];
        case Permission.InstancesBackupsCreate:
        case Permission.InstancesBackupsDownload:
            return [
                view,
                Permission.InstancesFilesRead,
                Permission.InstancesBackupsView,
            ];
        case Permission.InstancesBackupsRestore:
            return [
                view,
                Permission.InstancesFilesRead,
                Permission.InstancesFilesWrite,
                Permission.InstancesBackupsView,
            ];
        case Permission.InstancesBackupsDelete:
            return [view, Permission.InstancesBackupsView];
        case Permission.InstancesFilesWrite:
            return [view, Permission.InstancesFilesRead];
        case Permission.InstancesAgentManage:
            return [view, Permission.InstancesAgentView];
        case Permission.InstancesAppsManage:
        case Permission.InstancesAppsPower:
        case Permission.InstancesAppsConsole:
            return [view, Permission.InstancesAppsView];
        default:
            return [view];
    }
}

export async function visibleInstances(workspace?: string) {
    const query = new URLSearchParams();
    if (workspace) query.set("workspace_id", workspace);
    else query.set("personal", "true");
    const rows: Instance[] = [];
    for (;;) {
        const page = await api<InstanceListResponse>("/me/instances?" + query);
        rows.push(...page.instances);
        if (!page.next_cursor) return rows;
        query.set("before", page.next_cursor);
    }
}
