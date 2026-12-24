"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/features/auth/session";

export type PowerAction = "start" | "stop" | "restart";
export type InstanceAction =
    PowerAction | "force-stop" | "suspend" | "unsuspend";

// Keep the in-flight action visible when navigating between panel pages.
const actions = new Map<string, InstanceAction>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function notify() {
    listeners.forEach((listener) => listener());
}

export function usePower(id: string, base: string) {
    const { user } = useAuth();
    const key = user.id + "/" + id;
    const pending = useSyncExternalStore(
        subscribe,
        () => actions.get(key),
        () => undefined,
    );

    async function run(action: InstanceAction, name: string) {
        if (actions.has(key)) return;
        actions.set(key, action);
        notify();
        try {
            await api(base + "/" + action, "POST");
            const done = {
                start: "started",
                stop: "stopped",
                "force-stop": "powered off",
                restart: "restarted",
                suspend: "suspended",
                unsuspend: "unsuspended",
            };
            toast.success(name + " " + done[action]);
        } catch (error) {
            if (action === "suspend" || action === "unsuspend") {
                toast.error((error as Error).message);
                return;
            }
            const verb = action === "force-stop" ? "force stop" : action;
            toast.error("Couldn’t " + verb + " " + name, {
                description: (error as Error).message,
            });
        } finally {
            actions.delete(key);
            notify();
        }
    }

    return { pending, run };
}
