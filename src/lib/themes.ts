import { api } from "./api";
import type { Appearance } from "./panel-config";

export type Theme = {
    id: string;
    name: string;
    version: string;
    author: string;
    appearance: Appearance;
    thumbnail: boolean;
    size_bytes: number;
};

export const themeBase =
    (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:22016") +
    "/v1/themes/";

export function themeFile(id: string, file: string) {
    return themeBase + id + "/" + file;
}

// Draft assets require the administrator's session, including web fonts.
// Keep their temporary URLs and CSS in this tab, outside the public cache.
export async function previewStyles(id: string, signal: AbortSignal) {
    const parts = await api<(string | { asset: string })[]>(
        "/themes/" + id + "/preview",
    );
    const paths = new Set(
        parts.flatMap((part) => (typeof part === "string" ? [] : [part.asset])),
    );
    const urls = new Map<string, string>();

    const release = () => {
        for (const url of urls.values()) URL.revokeObjectURL(url);
        urls.clear();
    };
    signal.throwIfAborted();
    signal.addEventListener("abort", release, { once: true });

    try {
        const queue = [...paths];
        async function load() {
            while (queue.length) {
                const path = queue.shift()!;
                const response = await fetch(themeFile(id, "preview/" + path), {
                    credentials: "include",
                    signal,
                });
                if (!response.ok) throw new Error("Cannot load " + path);
                const blob = await response.blob();
                signal.throwIfAborted();
                urls.set(path, URL.createObjectURL(blob));
            }
        }
        await Promise.all(
            Array.from({ length: Math.min(4, queue.length) }, load),
        );
        return parts
            .map((part) =>
                typeof part === "string"
                    ? part
                    : 'url("' + urls.get(part.asset) + '")',
            )
            .join("");
    } catch (error) {
        release();
        throw error;
    }
}
