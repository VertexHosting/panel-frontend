"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
export function useData<T>(
    path: string | null,
    load?: (path: string, cancelled: () => boolean) => Promise<T>,
) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const sequence = useRef(0);
    const refresh = useCallback(async () => {
        const current = ++sequence.current;
        if (!path) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError("");
        try {
            const result = load
                ? await load(path, () => current !== sequence.current)
                : await api<T>(path);
            if (current === sequence.current) setData(result);
        } catch (error) {
            if (current === sequence.current)
                setError(
                    error instanceof Error
                        ? error.message
                        : "Unable to load this page.",
                );
        } finally {
            if (current === sequence.current) setLoading(false);
        }
    }, [path, load]);
    useEffect(() => {
        setData(null);
        void refresh();
        return () => {
            sequence.current++;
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
export function date(value: string) {
    return new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    });
}
