import { apiBase, api } from "@/lib/api";
import type { Appearance } from "@/features/config/panel-config";

export type Theme = {
    id: string;
    name: string;
    version: string;
    author: string;
    appearance: Appearance;
    thumbnail: boolean;
    size_bytes: number;
    user_selectable: boolean;
    revision: number;
};

export const themeBase = apiBase + "/themes/";

export function themeFile(id: string, file: string) {
    return themeBase + id + "/" + file;
}

export type Stylesheet = (string | { asset: string })[];
export type DraftPreview = {
    name: string;
    path: string;
    parts: Stylesheet;
    assets: Map<string, Blob>;
};

// Stored previews require the administrator's session, including web fonts.
// Keep their temporary URLs and CSS in this tab, outside the public cache.
export async function previewStyles(
    source: string | DraftPreview,
    signal: AbortSignal,
) {
    const parts =
        typeof source === "string"
            ? await api<Stylesheet>("/themes/" + source + "/preview")
            : source.parts;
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
                if (typeof source !== "string") {
                    const blob = source.assets.get(path);
                    if (!blob) throw new Error("Missing " + path);
                    urls.set(path, URL.createObjectURL(blob));
                    continue;
                }
                const response = await fetch(
                    themeFile(source, "preview/" + path),
                    {
                        credentials: "include",
                        signal,
                    },
                );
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
