"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import type { Access } from "@/lib/permissions";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/features/users/user";

type SessionState = {
    user: User | null;
    access: Access | null;
    loading: boolean;
    error: string;
    refresh: () => Promise<void>;
    setUser: (user: User) => void;
    signOut: () => void;
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
    const [user, setSessionUser] = useState<User | null>(null);
    const [access, setAccess] = useState<Access | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // A profile request can finish after sign-out or a switch to another account.
    const setUser = useCallback((profile: User) => {
        setSessionUser((current) =>
            current?.id === profile.id ? profile : current,
        );
    }, []);

    const signOut = useCallback(() => {
        setSessionUser(null);
        setAccess(null);
    }, []);

    const refresh = useCallback(async () => {
        const [profile, grants] = await Promise.all([
            api<User>("/me"),
            api<Access>("/me/permissions"),
        ]);
        setSessionUser(profile);
        setAccess(grants);
        setError("");
    }, []);

    useEffect(() => {
        async function loadSession() {
            try {
                await refresh();
            } catch (error) {
                // A visitor without a session can still use the public pages.
                if (error instanceof ApiError && error.status === 401) return;
                setError(
                    error instanceof Error
                        ? error.message
                        : "Unable to load your session.",
                );
            } finally {
                setLoading(false);
            }
        }

        void loadSession();
    }, [refresh]);

    useEffect(() => {
        if (!user) return;
        // Pick up theme changes from another device or an admin without reloading the panel.
        const syncAppearance = async () => {
            try {
                const profile = await api<User>("/me");
                setSessionUser((current) => {
                    if (current !== user || profile.id !== current.id)
                        return current;
                    if (
                        profile.appearance === current.appearance &&
                        profile.theme_id === current.theme_id
                    )
                        return current;
                    return {
                        ...current,
                        appearance: profile.appearance,
                        theme_id: profile.theme_id,
                    };
                });
            } catch {
                // Expired sessions are handled below. Keep the current selection while offline.
            }
        };
        window.addEventListener("focus", syncAppearance);
        window.addEventListener("vertex-session-expired", signOut);
        return () => {
            window.removeEventListener("focus", syncAppearance);
            window.removeEventListener("vertex-session-expired", signOut);
        };
    }, [user, signOut]);

    return (
        <SessionContext.Provider
            value={{ user, access, loading, error, refresh, setUser, signOut }}
        >
            {children}
        </SessionContext.Provider>
    );
}

export function useSession() {
    const session = useContext(SessionContext);
    if (!session) throw new Error("Session provider missing");
    return session;
}

// Only use this inside the signed-in panel. Public routes can call useSession().
export function useAuth() {
    const session = useSession();
    if (!session.user || !session.access) throw new Error("Sign in required");
    return { ...session, user: session.user, access: session.access };
}
