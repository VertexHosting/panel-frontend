"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

export function useApiData<T>(
    path: string | null,
    load?: (path: string, cancelled: () => boolean) => Promise<T>,
) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const latestRequest = useRef(0);

    const refresh = useCallback(async () => {
        // Only the latest request may update this screen, even if an older one finishes last.
        const requestId = ++latestRequest.current;
        const cancelled = () => requestId !== latestRequest.current;

        if (!path) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");
        try {
            const result = load
                ? await load(path, cancelled)
                : await api<T>(path);
            if (!cancelled()) setData(result);
        } catch (error) {
            if (cancelled()) return;
            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to load this page.",
            );
        } finally {
            if (!cancelled()) setLoading(false);
        }
    }, [path, load]);

    useEffect(() => {
        setData(null);
        void refresh();
        return () => {
            latestRequest.current++;
        };
    }, [refresh]);

    return {
        data,
        error,
        loading: loading && data === null,
        refreshing: loading && data !== null,
        refresh,
    };
}
