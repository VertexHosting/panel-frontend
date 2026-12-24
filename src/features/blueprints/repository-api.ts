import { api } from "@/lib/api";
import type { BlueprintDirectory, SavedBlueprint } from "./blueprint-library";

export const maxBlueprintBytes = 10_000_000;
const origin = "https://vertexapp.net";
const directory = "/vpanel/repository/";
export const catalogUrl = origin + directory + "index.json";

export type OfficialBlueprint = {
    identifier: string;
    name: string;
    version: string;
    description: string;
    instanceType: "container" | "virtual-machine" | null;
    menus: number;
    variables: number;
    size: number;
    sha256: string;
    url: string;
};

function validPackage(item: OfficialBlueprint) {
    return (
        item &&
        typeof item.identifier === "string" &&
        /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/.test(item.identifier) &&
        item.identifier.length <= 128 &&
        typeof item.name === "string" &&
        item.name.trim() &&
        typeof item.version === "string" &&
        item.version.trim() &&
        item.version.length <= 64 &&
        typeof item.description === "string" &&
        [null, "container", "virtual-machine"].includes(item.instanceType) &&
        Number.isSafeInteger(item.menus) &&
        item.menus >= 0 &&
        Number.isSafeInteger(item.variables) &&
        item.variables >= 0 &&
        Number.isSafeInteger(item.size) &&
        item.size > 0 &&
        typeof item.sha256 === "string" &&
        /^[a-f0-9]{64}$/.test(item.sha256) &&
        item.url === directory + item.sha256 + ".vbp"
    );
}

// Public requests must never carry panel credentials or follow redirects.
async function repositoryFile(url: string) {
    const response = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error("Repository returned " + response.status);
    return response;
}

export async function loadCatalog(url: string): Promise<OfficialBlueprint[]> {
    try {
        const response = await repositoryFile(url);
        const catalog = await response.json();
        if (
            catalog?.format === 1 &&
            Array.isArray(catalog.packages) &&
            catalog.packages.every(validPackage)
        )
            return catalog.packages;
    } catch {
        throw new Error(
            "Couldn’t load the official repository. Check your connection and try again.",
        );
    }
    throw new Error("The official repository returned an invalid catalog.");
}

export async function loadLibrary(path: string, cancelled: () => boolean) {
    // The API returns summaries only. An exact match can be on any page.
    const saved = new Map<string, SavedBlueprint[]>();
    let cursor: string | null = null;
    do {
        const page: BlueprintDirectory = await api(path, "GET", undefined, {
            limit: 100,
            ...(cursor ? { before: cursor } : {}),
        });
        for (const item of page.blueprints) {
            const versions = saved.get(item.identifier);
            if (versions) versions.push(item);
            else saved.set(item.identifier, [item]);
        }
        cursor = page.next_cursor;
    } while (cursor && !cancelled());
    return saved;
}

export function versionStatus(
    item: OfficialBlueprint,
    versions: SavedBlueprint[],
) {
    if (!versions.length) return;
    if (versions.some((saved) => saved.version === item.version))
        return "Different build";
    // Blueprint versions can also be arbitrary labels. Only order numeric releases.
    const release = /^\d+\.\d+\.\d+$/;
    if (
        release.test(item.version) &&
        versions.every(
            (saved) =>
                release.test(saved.version) &&
                item.version.localeCompare(saved.version, "en", {
                    numeric: true,
                }) > 0,
        )
    )
        return "Update available";
    return "Different version";
}

export async function downloadBlueprint(item: OfficialBlueprint) {
    if (item.size > maxBlueprintBytes)
        throw new Error("This package exceeds the 10 MB limit.");
    if (!globalThis.crypto?.subtle)
        throw new Error(
            "Open vPanel over HTTPS to verify blueprint downloads.",
        );

    const response = await repositoryFile(origin + item.url).catch(() => {
        throw new Error(
            "Couldn’t download the blueprint. Refresh the repository and try again.",
        );
    });
    const reader = response.body?.getReader();
    if (!reader) throw new Error("The downloaded package was empty.");
    const data = new Uint8Array(item.size);
    let offset = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (offset + value.length > item.size) {
            await reader.cancel();
            throw new Error("The download exceeded the published size.");
        }
        data.set(value, offset);
        offset += value.length;
    }
    if (offset !== item.size)
        throw new Error("The blueprint download was incomplete.");

    const digest = await crypto.subtle.digest("SHA-256", data);
    const hash = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
    ).join("");
    if (hash !== item.sha256)
        throw new Error(
            "The checksum didn’t match. Refresh the repository and try again.",
        );

    const filename = (item.identifier + "-" + item.version).replace(
        /[^a-zA-Z0-9._-]/g,
        "-",
    );
    return new File([data], filename + ".vbp", {
        type: "application/octet-stream",
    });
}

export function uploadBlueprint(file: File) {
    const body = new FormData();
    body.set("blueprint", file);
    return api<SavedBlueprint>("/blueprints", "POST", body);
}
