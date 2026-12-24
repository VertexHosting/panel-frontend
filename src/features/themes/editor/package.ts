import { changeDesign } from "./design";
import { palettes } from "./palette";
import { byteLimit, byteLimits } from "@/lib/sizes";
import { api, buildPackage } from "@/lib/api";
import type { Entry } from "@/components/package-editor/entry";
import { appearances, type Appearance } from "@/features/config/panel-config";
import type { Stylesheet } from "@/features/themes/themes";

type Manifest = {
    name: string;
    author: string;
    version: string;
    extends: Appearance;
    format_version: 1;
};

export type Opened = {
    filename: string;
    manifest: Manifest;
    css: string;
    files: Record<string, string>;
    sha256: string | null;
    in_use: boolean;
};

export type Draft = {
    filename: string;
    manifest: string;
    css: string;
    files: Entry[];
};

export const writeManifest = (data: Manifest) =>
    JSON.stringify(data, null, 4) + "\n";

export function readManifest(raw: string): Manifest {
    const data = JSON.parse(raw);
    if (
        !data ||
        data.format_version !== 1 ||
        typeof data.extends !== "string" ||
        !Object.hasOwn(appearances, data.extends) ||
        [data.name, data.author, data.version].some(
            (value) => typeof value !== "string",
        )
    )
        throw new Error(
            "Check name, author, version, format_version and extends in manifest.json.",
        );
    return data;
}

export function starter(author: string, layout: Appearance): Draft {
    return {
        filename: "my-theme.vpt",
        manifest: writeManifest({
            name: "My theme",
            author,
            version: "1.0.0",
            format_version: 1,
            extends: layout,
        }),
        css: changeDesign("", {
            colors: palettes[0].colors,
            wallpaper: "glow",
        }),
        files: [],
    };
}

function mime(path: string) {
    switch (path.split(".").pop()?.toLowerCase()) {
        case "woff2":
            return "font/woff2";
        case "webp":
            return "image/webp";
        case "jpg":
        case "jpeg":
            return "image/jpeg";
        default:
            return "image/png";
    }
}

export function unpack(doc: Opened): Draft {
    const files = Object.entries(doc.files).map(([path, value]) => {
        const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
        return { path, data: new Blob([bytes], { type: mime(path) }) };
    });
    return {
        filename: doc.filename,
        manifest: writeManifest(doc.manifest),
        css: doc.css,
        files,
    };
}

export function upload(file: File) {
    const form = new FormData();
    form.set("theme", file);
    return form;
}

export async function openPackage(file: File) {
    if (!/\.vpt$/i.test(file.name) || !file.size || file.size > 10_000_000)
        throw new Error("Choose a nonempty .vpt file up to 10 MB.");
    return unpack(
        await api<Opened>("/themes/editor/open", "POST", upload(file)),
    );
}

export function checkFiles(files: Entry[]) {
    const seen = new Set<string>();
    let size = 0;
    for (const { path, data } of files) {
        const thumbnail = path === "preview.png";
        if (
            !thumbnail &&
            (!/^assets\/(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*\.(png|jpe?g|woff2|webp)$/i.test(
                path,
            ) ||
                path.length > 200)
        )
            throw new Error(
                "Use PNG, JPEG, WebP or WOFF2 assets with simple filenames and no spaces.",
            );
        if (seen.has(path))
            throw new Error(path + " is already in this package.");
        if (!data.size || data.size > (thumbnail ? 2_000_000 : 5_000_000))
            throw new Error(
                path +
                    " must be nonempty and up to " +
                    (thumbnail ? "2" : "5") +
                    " MB.",
            );
        seen.add(path);
        size += data.size;
    }
    if (files.length > 126 || size > 20_000_000)
        throw new Error(
            "Use up to 128 files and 20 MB unpacked, including manifest.json and theme.css.",
        );
    return size;
}

export async function build(draft: Draft) {
    const filename = draft.filename.trim();
    if (
        !/^.+\.vpt$/i.test(filename) ||
        /[\\/]/.test(filename) ||
        new Blob([filename]).size > 255
    )
        throw new Error(
            "Enter a filename ending in .vpt without a folder path.",
        );
    readManifest(draft.manifest);
    const manifest = new Blob([draft.manifest]);
    const css = new Blob([draft.css]);
    if (
        manifest.size > byteLimits.themeManifest ||
        css.size > byteLimits.themeCss
    )
        throw new Error(
            `Use up to ${byteLimit(byteLimits.themeManifest)} for manifest.json and ${byteLimit(byteLimits.themeCss)} for theme.css.`,
        );
    if (checkFiles(draft.files) + manifest.size + css.size > 20_000_000)
        throw new Error("The uncompressed package exceeds 20 MB.");
    const form = new FormData();
    form.set("manifest.json", manifest, "manifest.json");
    form.set("theme.css", css, "theme.css");
    for (const { path, data } of draft.files) form.set(path, data, "asset");
    const archive = await buildPackage(form, "themes");
    return new File([archive], filename, { type: "application/octet-stream" });
}

export async function previewDraft(draft: Draft, file: File, path: string) {
    const manifest = readManifest(draft.manifest);
    const parts = await api<Stylesheet>(
        "/themes/editor/preview",
        "POST",
        upload(file),
    );
    const assets = new Map(
        draft.files.map(({ path, data }) => [
            path,
            data.slice(0, data.size, mime(path)),
        ]),
    );
    return {
        appearance: manifest.extends,
        draft: { name: manifest.name, path, parts, assets },
    };
}
