"use client";

import { useEffect, useState } from "react";
import { useApiData } from "./use-api-data";

// Never stack slow requests. A hidden tab resumes with a fresh reading.
export function usePolling(
    enabled: boolean,
    delay: number,
    refresh: () => Promise<void>,
) {
    useEffect(() => {
        if (!enabled) return;
        let timer: ReturnType<typeof setTimeout>;
        let stopped = false;
        let pending = false;
        const schedule = () => {
            if (!stopped && !document.hidden) timer = setTimeout(tick, delay);
        };
        async function tick() {
            if (pending || stopped || document.hidden) return;
            pending = true;
            try {
                await refresh();
            } finally {
                pending = false;
                schedule();
            }
        }
        const visibility = () => {
            clearTimeout(timer);
            if (!document.hidden) void tick();
        };
        schedule();
        document.addEventListener("visibilitychange", visibility);
        return () => {
            stopped = true;
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", visibility);
        };
    }, [enabled, delay, refresh]);
}

export function usePolledApiData<T>(
    path: string | null,
    delay: number,
    live: boolean,
    load?: (path: string, cancelled: () => boolean) => Promise<T>,
) {
    const result = useApiData<T>(path, load);
    const [failed, setFailed] = useState("");
    useEffect(() => {
        if (!result.loading && !result.refreshing) setFailed(result.error);
    }, [result.loading, result.refreshing, result.error]);
    usePolling(
        Boolean(path) && live && !result.loading && !result.refreshing,
        delay,
        result.refresh,
    );
    return { ...result, error: result.error || failed };
}
