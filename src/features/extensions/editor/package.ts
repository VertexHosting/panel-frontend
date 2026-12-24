import { byteLimit, byteLimits } from "@/lib/sizes";
import { buildPackage } from "@/lib/api";
import type { Extension } from "@/features/extensions/registry";

export type Manifest = Omit<Extension, "origin" | "api_url" | "revision">;
export type Opened = {
    manifest: Manifest;
    files: Record<string, string>;
    revision: string | null;
    enabled: boolean;
};
export type Entry = { path: string; data: string | Blob };
export type Draft = { manifest: string; files: Entry[] };

export const maxBytes = 10_000_000;
export const textFile = /\.(html|js|mjs|css|json|svg)$/;
export const formats = ".html,.css,.js,.mjs,.json,.svg,.jpg,.png,.webp,.woff2";
export const slug = /^[a-z0-9][a-z0-9.-]{0,79}$/;
export function serialize(manifest: Manifest) {
    const formatted = JSON.stringify(manifest, null, 4) + "\n";
    // A valid compact manifest can exceed the byte limit after indentation.
    return new Blob([formatted]).size <= byteLimits.extensionManifest
        ? formatted
        : JSON.stringify(manifest);
}

// An incomplete JSON edit should never throw in a visual form or be overwritten by it.
function fields(record: unknown, keys: string[]) {
    return (
        !!record &&
        typeof record === "object" &&
        keys.every(
            (k) => typeof (record as Record<string, unknown>)[k] === "string",
        )
    );
}
export function parse(raw: string): Manifest {
    const m = JSON.parse(raw) as Manifest;
    if (!fields(m, ["id", "name", "version"]) || m.format_version !== 1)
        throw new Error("Include a name, id, version and format_version of 1.");
    if (
        !Array.isArray(m.pages) ||
        !m.pages.every((p) => fields(p, ["id", "entry", "title"]))
    )
        throw new Error("Every page needs an id, title and HTML entry.");
    if (
        !Array.isArray(m.slots) ||
        !m.slots.every((s) => {
            if (s?.slot === "instance.overview")
                return fields(s, ["title", "entry"]);
            return (
                (s?.slot === "workspace.navigation" ||
                    s?.slot === "instance.actions") &&
                fields(s, ["label", "page"])
            );
        })
    )
        throw new Error(
            "Check the slots array. Links need a label and page. Cards need a title and entry.",
        );
    return m;
}

export function readData(path: string, bytes: Uint8Array<ArrayBuffer>): Entry {
    if (textFile.test(path)) {
        try {
            return {
                path,
                data: new TextDecoder("utf-8", {
                    fatal: true,
                    ignoreBOM: true,
                }).decode(bytes),
            };
        } catch {
            /* Keep non-UTF-8 assets byte-for-byte. */
        }
    }
    return { path, data: new Blob([bytes]) };
}
export function unpack(doc: Opened): Draft {
    return {
        manifest: serialize(doc.manifest),
        files: Object.entries(doc.files).map(([key, b64]) =>
            readData(
                key.slice("dist/".length),
                Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
            ),
        ),
    };
}

export function checkPath(path: string, files: Entry[]) {
    if (
        path.length > 507 ||
        !path
            .split("/")
            .every((part) => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part))
    )
        throw new Error(
            "Use a path relative to dist/ with letters, numbers, dots, dashes or underscores.",
        );
    if (!formats.split(",").some((ext) => path.endsWith(ext)))
        throw new Error("Unsupported file type for " + path + ".");
    if (files.some((f) => f.path === path))
        throw new Error(path + " already exists. Use Replace to update it.");
}

export function rename(draft: Draft, oldPath: string, path: string): Draft {
    const model = parse(draft.manifest);
    const files = draft.files.map((f) =>
        f.path === oldPath ? { ...f, path } : f,
    );
    const update = <T extends { entry: string }>(obj: T) =>
        obj.entry === oldPath ? { ...obj, entry: path } : obj;
    model.pages = model.pages.map(update);
    model.slots = model.slots.map((s) =>
        s.slot === "instance.overview" ? update(s) : s,
    );
    return { manifest: serialize(model), files };
}

export function filename(m?: Manifest) {
    return m && slug.test(m.id) && slug.test(m.version)
        ? m.id + "-" + m.version + ".vpx"
        : "extension.vpx";
}
export async function build(draft: Draft) {
    const model = parse(draft.manifest);
    if (!slug.test(model.id) || !slug.test(model.version))
        throw new Error(
            "Use up to 80 lowercase letters, digits, dashes and dots for the ID and version. Start with a letter or digit.",
        );
    const pages = new Set<string>();
    const html = new Set(
        draft.files.filter((f) => f.path.endsWith(".html")).map((f) => f.path),
    );
    for (const page of model.pages) {
        if (!slug.test(page.id) || pages.has(page.id))
            throw new Error(
                "Check the page ID for “" +
                    page.title +
                    "”. Each page needs a unique lowercase ID.",
            );
        if (!html.has(page.entry))
            throw new Error(
                "Choose an existing HTML file for “" + page.title + "”.",
            );
        pages.add(page.id);
    }
    const links = new Set<string>();
    for (const s of model.slots) {
        if (s.slot === "instance.overview") {
            if (!html.has(s.entry))
                throw new Error(
                    "Choose an existing HTML file for “" + s.title + "”.",
                );
        } else {
            if (!pages.has(s.page))
                throw new Error("Choose a page for “" + s.label + "”.");
            const key = s.slot + "/" + s.page;
            if (links.has(key))
                throw new Error(
                    "Each page can appear only once per placement. Check “" +
                        s.label +
                        "”.",
                );
            links.add(key);
        }
    }
    const form = new FormData();
    const manifest = new Blob([draft.manifest]);
    let size = manifest.size;
    if (size > byteLimits.extensionManifest)
        throw new Error(
            `manifest.json exceeds ${byteLimit(byteLimits.extensionManifest)}.`,
        );
    if (draft.files.length > 511)
        throw new Error("Use up to 511 files in dist/.");
    form.set("manifest.json", manifest, "manifest.json");
    for (const file of draft.files) {
        const data =
            typeof file.data === "string" ? new Blob([file.data]) : file.data;
        size += data.size;
        if (size > maxBytes)
            throw new Error("The uncompressed package exceeds 10 MB.");
        form.append("dist/" + file.path, data, "asset");
    }
    return new File([await buildPackage(form, "extensions")], filename(model), {
        type: "application/octet-stream",
    });
}
