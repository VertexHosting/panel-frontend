"use client";
import { useEffect, useState } from "react";
import { displayName } from "./api";
import { useAuth, allowed } from "./auth";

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

export type Inventory = { instances: Instance[]; next_cursor: string | null };
export type GuestContext = {
    base: string;
    row: Instance;
    can: (bit: number) => boolean;
    advanced: boolean;
    refresh: () => void;
};
export function useInstanceAccess(admin: boolean, permissions?: string | null) {
    const { access } = useAuth();
    const mask = BigInt(permissions ?? "0");
    return (bit: number) =>
        admin ? allowed(access, bit) : (mask & (1n << BigInt(bit))) !== 0n;
}

export function useAdvanced() {
    const { user } = useAuth();
    const key = "vpanel-instance-advanced-" + user.id;
    const [enabled, setEnabled] = useState(false);
    useEffect(() => {
        const read = () => {
            try {
                setEnabled(localStorage.getItem(key) === "true");
            } catch {}
        };
        read();
        window.addEventListener("storage", read);
        return () => window.removeEventListener("storage", read);
    }, [key]);
    return [
        enabled,
        (checked: boolean) => {
            setEnabled(checked);
            try {
                localStorage.setItem(key, String(checked));
            } catch {}
        },
    ] as const;
}

export const field = (data: FormData, key: string) =>
    String(data.get(key) ?? "").trim();
export const optional = (data: FormData, key: string) =>
    field(data, key) || undefined;
export function parseObject(text: string) {
    if (!text.trim()) return undefined;
    const result = JSON.parse(text);
    if (!result || typeof result !== "object" || Array.isArray(result))
        throw new Error("Enter a JSON object.");
    return result;
}
export function guestUrl(path: string) {
    return new URL(
        (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:22016") +
            "/v1" +
            path,
        window.location.href,
    );
}
