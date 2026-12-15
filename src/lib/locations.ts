"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
export type LocationOption = {
    id: string;
    label: string;
    slug: string;
    description: string | null;
    color_hex: string | null;
    created_at: string;
};
export function useLocations(enabled: boolean) {
    const [data, setData] = useState<{ locations: LocationOption[] } | null>(
        null,
    );
    const [loading, setLoading] = useState(enabled);
    const [error, setError] = useState("");
    const sequence = useRef(0);
    const refresh = useCallback(async () => {
        const current = ++sequence.current;
        if (!enabled) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError("");
        try {
            const all: LocationOption[] = [];
            let cursor: string | null = null;
            const seen = new Set<string>();
            do {
                const page: {
                    locations: LocationOption[];
                    next_cursor: string | null;
                } = await api<{
                    locations: LocationOption[];
                    next_cursor: string | null;
                }>(
                    `/vnode-locations?limit=100${cursor ? `&before=${cursor}` : ""}`,
                );
                if (current !== sequence.current) return;
                all.push(...page.locations);
                cursor = page.next_cursor;
                if (cursor && seen.has(cursor))
                    throw new Error("Unable to load additional locations.");
                if (cursor) seen.add(cursor);
            } while (cursor);
            if (current === sequence.current) setData({ locations: all });
        } catch (error) {
            if (current === sequence.current)
                setError((error as Error).message);
        } finally {
            if (current === sequence.current) setLoading(false);
        }
    }, [enabled]);
    useEffect(() => {
        void refresh();
        return () => {
            sequence.current++;
        };
    }, [refresh]);
    return { data, loading, error, refresh };
}
