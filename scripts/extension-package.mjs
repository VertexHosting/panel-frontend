import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { unzipSync } from "fflate";

export const types = new Map([
    [".html", "text/html; charset=utf-8"],
    [".css", "text/css"],
    [".js", "text/javascript"],
    [".mjs", "text/javascript"],
    [".json", "application/json"],
    [".png", "image/png"],
    [".webp", "image/webp"],
    [".jpg", "image/jpeg"],
    [".svg", "image/svg+xml"],
    [".woff2", "font/woff2"],
]);
// Both preview paths use the same rules. Never extract a package to disk.
const maxBytes = 10_000_000;
const manifestName = "manifest.json";
function validateFiles() {
    const paths = new Set();
    let expanded = 0;
    return (name, size) => {
        if (name === manifestName) {
            if (size > 32768) throw new Error("Manifest exceeds 32 KiB");
        } else if (
            name.length > 512 ||
            !name.startsWith("dist/") ||
            !types.has(extname(name)) ||
            !name
                .split("/")
                .every((part) => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part))
        )
            throw new Error(`Unsupported asset path: ${name}`);
        if (paths.has(name)) throw new Error(`Duplicate asset: ${name}`);
        paths.add(name);
        expanded += size;
        if (expanded > maxBytes || paths.size > 512) {
            throw new Error("Extension exceeds 10 MB expanded or 512 files");
        }
    };
}

function readDirectory(root) {
    const files = Object.create(null);
    const check = validateFiles();
    function add(name) {
        const path = join(root, name);
        const stat = lstatSync(path);
        if (!stat.isFile()) throw new Error(`Expected a regular file: ${path}`);
        check(name, stat.size);
        files[name] = readFileSync(path);
    }
    function walk(folder) {
        const path = join(root, folder);
        if (!lstatSync(path).isDirectory())
            throw new Error(`Expected a directory: ${path}`);
        for (const item of readdirSync(path, { withFileTypes: true })) {
            if (item.name.startsWith(".") || item.name.endsWith(".map"))
                continue;
            const name = folder + "/" + item.name;
            if (item.isDirectory()) walk(name);
            else add(name);
        }
    }
    add(manifestName);
    walk("dist");
    return files;
}

function readArchive(path) {
    const stat = lstatSync(path);
    if (!stat.isFile() || !path.endsWith(".vpx") || stat.size > maxBytes) {
        throw new Error(
            "Choose a .vpx package up to 10 MB or an unpacked directory",
        );
    }
    const check = validateFiles();
    return unzipSync(readFileSync(path), {
        filter({ name, size, originalSize, attrs, compression }) {
            if (name.endsWith("/") && !originalSize) return false;
            if (
                attrs >>> 28 === 10 ||
                (!compression && size !== originalSize)
            ) {
                throw new Error(`Invalid file: ${name}`);
            }
            check(name, originalSize);
            return true;
        },
    });
}

export function readPackage(path) {
    const files = lstatSync(path).isDirectory()
        ? readDirectory(path)
        : readArchive(path);
    if (!files[manifestName]) throw new Error("Missing manifest.json");
    const manifest = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(files[manifestName]),
    );
    const { format_version, id, version, name, pages, slots } = manifest;
    const only = (object, keys) =>
        object &&
        typeof object === "object" &&
        Object.keys(object).every((key) => keys.includes(key));
    const label = (value) =>
        typeof value === "string" &&
        value.trim() &&
        value.length <= 80 &&
        !/\p{Cc}/u.test(value);
    const slug = (value) => label(value) && /^[a-z0-9][a-z0-9.-]*$/.test(value);
    const html = (entry) =>
        typeof entry === "string" &&
        entry.endsWith(".html") &&
        files["dist/" + entry];
    if (
        !only(manifest, [
            "format_version",
            "id",
            "name",
            "version",
            "pages",
            "slots",
        ]) ||
        format_version !== 1 ||
        !slug(id) ||
        !slug(version) ||
        !label(name) ||
        !Array.isArray(pages) ||
        !Array.isArray(slots)
    ) {
        throw new Error(`${path}: invalid extension manifest`);
    }
    const pageIds = new Set();
    for (const page of pages) {
        if (
            !only(page, ["id", "title", "entry"]) ||
            !slug(page.id) ||
            pageIds.has(page.id) ||
            !label(page.title) ||
            !html(page.entry)
        ) {
            throw new Error(
                `${path}: invalid page, duplicate ID or missing HTML entry`,
            );
        }
        pageIds.add(page.id);
    }
    const links = new Set();
    for (const item of slots) {
        if (
            only(item, ["slot", "title", "entry"]) &&
            item.slot === "instance.overview" &&
            label(item.title) &&
            html(item.entry)
        )
            continue;
        if (!only(item, ["slot", "label", "page"]))
            throw new Error(`${path}: invalid slot fields`);
        const link = item.slot + ":" + item.page;
        if (
            !["workspace.navigation", "instance.actions"].includes(item.slot) ||
            !label(item.label) ||
            !pageIds.has(item.page) ||
            links.has(link)
        ) {
            throw new Error(
                `${path}: invalid slot, duplicate link or unknown page`,
            );
        }
        links.add(link);
    }
    return {
        manifest: { format_version, id, version, name, pages, slots },
        files,
    };
}
