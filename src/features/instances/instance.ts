import { displayName } from "@/features/users/user";

export type Instance = {
    id: string;
    name: string;
    kind: string | null;
    maintenance: boolean;
    suspended: boolean;
    is_favorite: boolean;
    workspace_id: string | null;
    workspace_name: string | null;
    permissions: string | null;
    can_move: boolean;
    admin?: {
        vnode_id: string;
        label: string;
        remote_id: string;
        owner_id: string | null;
        username: string | null;
        owner_name?: string | null;
        can_view_workspace?: boolean;
    };
};
export function assignedTo(instance: Instance) {
    if (instance.workspace_name) return instance.workspace_name;
    const owner = instance.admin;
    return owner?.username
        ? displayName(owner.owner_name, owner.username)
        : "Unassigned";
}

export function instanceLabel(instance: Instance, options: Instance[]) {
    const duplicate = options.some(
        (other) => other.id !== instance.id && other.name === instance.name,
    );
    return duplicate ? instance.name + " · " + instance.id : instance.name;
}

export type InstanceListResponse = {
    instances: Instance[];
    next_cursor: string | null;
};
export type InstancePanelProps = {
    base: string;
    row: Instance;
    can: (bit: number) => boolean;
    advanced: boolean;
    refresh: () => void;
};
