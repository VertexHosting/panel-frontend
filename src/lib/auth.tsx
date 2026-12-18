"use client";
import { createContext, useContext } from "react";
import type { User } from "./api";

export type Access = {
    effective_permissions: string;
    effective_instance_permissions: string;
    highest_position: number;
    roles: { kind: string; position: number }[];
    is_owner: boolean;
};
export type Session = {
    user: User | null;
    access: Access | null;
    loading: boolean;
    error: string;
    refresh: () => Promise<void>;
    setUser: (user: User) => void;
    signOut: () => void;
};
export const SessionContext = createContext<Session | null>(null);
export function useSession() {
    const session = useContext(SessionContext);
    if (!session) throw new Error("Session provider missing");
    return session;
}
export function useAuth() {
    const session = useSession();
    if (!session.user || !session.access) throw new Error("Sign in required");
    return { ...session, user: session.user, access: session.access };
}
export function allowed(access: Access, bit: number) {
    const mask = BigInt(access.effective_permissions);
    return (
        access.is_owner ||
        (mask & 1n) !== 0n ||
        (mask & (1n << BigInt(bit))) !== 0n
    );
}
export function canManageRole(
    access: Access,
    role: {
        kind: string;
        position: number;
        permissions: string;
        instance_permissions: string;
    },
) {
    if (role.kind === "everyone") return access.is_owner;
    return (
        role.kind === "custom" &&
        role.position > access.highest_position &&
        (BigInt(role.permissions) & ~BigInt(access.effective_permissions)) ===
            0n &&
        (BigInt(role.instance_permissions ?? "0") &
            ~BigInt(access.effective_instance_permissions ?? "0")) ===
            0n
    );
}

export const ADMIN_ACCESS = 146;
