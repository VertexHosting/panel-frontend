"use client";

import { hasPermission, hasBit, type Access } from "@/lib/permissions";
import { useAuth } from "@/features/auth/session";

export function useInstanceAccess(admin: boolean, permissions?: string | null) {
    const { access } = useAuth();
    return instanceAccess(access, admin, permissions);
}

export function instanceAccess(
    access: Access,
    admin: boolean,
    permissions?: string | null,
) {
    // Admin routes use panel grants. On personal and workspace routes the API
    // already combined ownership, shared access and instance overrides.
    if (admin) return (bit: number) => hasPermission(access, bit);
    const mask = BigInt(permissions ?? "0");
    return (bit: number) => hasBit(mask, bit);
}
