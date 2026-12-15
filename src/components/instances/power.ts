"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export type PowerAction = "start" | "stop" | "restart";

// Keep the in-flight action visible when navigating between panel pages.
const actions = new Map<string, PowerAction>();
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

    async function run(action: PowerAction, name: string) {
        if (actions.has(key)) return;
        actions.set(key, action);
        notify();
        try {
            await api(base + "/" + action, "POST");
            const done = {
                start: "started",
                stop: "stopped",
                restart: "restarted",
            };
            toast.success(name + " " + done[action]);
        } catch (error) {
            toast.error("Couldn’t " + action + " " + name, {
                description: (error as Error).message,
            });
        } finally {
            actions.delete(key);
            notify();
        }
    }

    return { pending, run };
}
