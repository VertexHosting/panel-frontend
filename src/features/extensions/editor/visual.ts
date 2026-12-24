import {
    checkPath,
    parse,
    serialize,
    slug,
    type Draft,
    type Entry,
    type Manifest,
} from "./package";

import type { RequestBlock, FieldBlock, Visibility } from "./actions";
import { validAction, validVisibility } from "./actions";

export type Block = (
    | RequestBlock
    | FieldBlock
    | {
          type: "hero";
          title: string;
          text: string;
          icon: "book" | "server" | "life" | "terminal" | "clock" | "sparkles";
      }
    | { type: "heading"; text: string }
    | { type: "text"; text: string }
    | {
          type: "notice";
          title: string;
          text: string;
          tone: "info" | "success" | "warning" | "danger";
      }
    | { type: "button"; label: string; target: string }
    | { type: "snippet"; label: string; text: string }
    | { type: "faq"; title: string; text: string }
    | { type: "check"; text: string }
    | { type: "image"; path: string; alt: string }
    | { type: "divider" }
    | { type: "instance" }
) & { visible?: Visibility };

export type Page = {
    id: string;
    title: string;
    sidebar: boolean;
    action: boolean;
    card: boolean;
    blocks: Block[];
};

export type Design = {
    name: string;
    id: string;
    version: string;
    accent: string;
    appearance: "dark" | "light";
    pages: Page[];
};

export type LayoutRuntime = {
    bridge: string;
    blocks: string;
    style: string;
    app: string;
    interactive: Record<string, string>;
};

const runtimeFiles: [Exclude<keyof LayoutRuntime, "interactive">, string][] = [
    ["bridge", "vpanel.js"],
    ["blocks", "blocks.js"],
    ["style", "style.css"],
    ["app", "app.js"],
];
const prefix = "export default ";

function pageEntry(id: string) {
    return "page-" + id + ".html";
}

export function interactivePage(page: Page) {
    return page.blocks.some(
        (b) => b.type === "request" || b.type === "field" || b.visible,
    );
}

function pageHtml(page: Page) {
    const scripts = interactivePage(page)
        ? '<link rel="stylesheet" href="./interactive.css">\n    <script type="module" src="./live.js"></script>'
        : '<script type="module" src="./app.js"></script>';
    const title = page.title
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    return `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <link rel="stylesheet" href="./style.css">
    ${scripts}
</head>
<body data-page="${page.id}">
    <main class="vx-paper"></main>
</body>
</html>
`;
}

function manifestFor(design: Design): Manifest {
    const { id, name, version } = design;
    const pages: Manifest["pages"] = [];
    const slots: Manifest["slots"] = [];
    const ids = new Set<string>();
    for (const page of design.pages) {
        if (!slug.test(page.id) || ids.has(page.id))
            throw new Error("Each page needs a unique, valid ID.");
        ids.add(page.id);
        const entry = pageEntry(page.id);
        const { title } = page;
        pages.push({ id: page.id, title, entry });
        if (page.sidebar)
            slots.push({
                slot: "workspace.navigation",
                label: title,
                page: page.id,
            });
        if (page.action)
            slots.push({
                slot: "instance.actions",
                label: title,
                page: page.id,
            });
        if (page.card) slots.push({ slot: "instance.overview", title, entry });
    }
    return { format_version: 1, id, name, version, pages, slots };
}

export function toDraft(
    design: Design,
    runtime: LayoutRuntime,
    assets: Entry[],
): Draft {
    const manifest = serialize(manifestFor(design));
    const { accent, appearance, pages } = design;
    const content = JSON.stringify(
        { format: 1, accent, appearance, pages },
        null,
        4,
    );
    const files: Entry[] = runtimeFiles.map(([key, path]) => ({
        path,
        data: runtime[key],
    }));
    files.push({ path: "content.js", data: prefix + content + ";\n" });
    for (const page of pages)
        files.push({ path: pageEntry(page.id), data: pageHtml(page) });

    const paths = new Set(files.map((file) => file.path));
    for (const file of assets) {
        if (paths.has(file.path))
            throw new Error(
                "A file already uses " +
                    file.path +
                    ". Rename it in Advanced mode first.",
            );
        paths.add(file.path);
        files.push(file);
    }
    // Only interactive pages need the extra modules. Keep advanced edits verbatim.
    if (pages.some(interactivePage)) {
        for (const [path, data] of Object.entries(runtime.interactive)) {
            if (!paths.has(path)) files.push({ path, data });
        }
    }
    return { manifest, files };
}

function hasFields(
    value: unknown,
    ...keys: string[]
): value is Record<string, unknown> {
    return (
        !!value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.keys(value).length === keys.length &&
        keys.every((key) => Object.hasOwn(value, key))
    );
}

function validBlock(value: unknown): value is Block {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    const { visible, ...content } = value as Record<string, unknown>;
    if (visible !== undefined && !validVisibility(visible)) return false;
    if (content.type === "request" || content.type === "field")
        return validAction(content);
    return validStaticBlock(content);
}

function validStaticBlock(value: unknown) {
    if (
        !value ||
        typeof value !== "object" ||
        !Object.values(value).every((field) => typeof field === "string")
    )
        return false;
    const block = value as Record<string, string>;
    switch (block.type) {
        case "hero":
            return (
                hasFields(block, "type", "title", "text", "icon") &&
                [
                    "book",
                    "server",
                    "life",
                    "terminal",
                    "clock",
                    "sparkles",
                ].includes(block.icon)
            );
        case "notice":
            return (
                hasFields(block, "type", "title", "text", "tone") &&
                ["info", "success", "warning", "danger"].includes(block.tone)
            );
        case "button":
            return hasFields(block, "type", "label", "target");
        case "snippet":
            return hasFields(block, "type", "label", "text");
        case "faq":
            return hasFields(block, "type", "title", "text");
        case "image":
            if (!hasFields(block, "type", "path", "alt")) return false;
            if (!block.path) return true;
            checkPath(block.path, []);
            return /\.(jpg|png|webp)$/.test(block.path);
        case "heading":
        case "text":
        case "check":
            return hasFields(block, "type", "text");
        case "divider":
        case "instance":
            return hasFields(block, "type");
        default:
            return false;
    }
}

function validPage(page: unknown): page is Page {
    return (
        hasFields(page, "id", "title", "sidebar", "action", "card", "blocks") &&
        typeof page.id === "string" &&
        typeof page.title === "string" &&
        typeof page.sidebar === "boolean" &&
        typeof page.action === "boolean" &&
        typeof page.card === "boolean" &&
        Array.isArray(page.blocks) &&
        page.blocks.every(validBlock)
    );
}

// The API may reorder object keys, but page and placement order is meaningful.
function matches(actual: unknown, expected: unknown): boolean {
    if (!expected || typeof expected !== "object") return actual === expected;
    if (Array.isArray(expected))
        return (
            Array.isArray(actual) &&
            actual.length === expected.length &&
            expected.every((item, index) => matches(actual[index], item))
        );
    return (
        hasFields(actual, ...Object.keys(expected)) &&
        Object.entries(expected).every(([key, item]) =>
            matches(actual[key], item),
        )
    );
}

// Read the data portion only. Never import or execute a package to identify it.
export function readDesign(draft: Draft): Design | null {
    try {
        const files = new Map(
            draft.files.map(({ path, data }) => [path, data]),
        );
        if (
            files.size !== draft.files.length ||
            runtimeFiles.some(([, path]) => typeof files.get(path) !== "string")
        )
            return null;
        const source = files.get("content.js");
        if (
            typeof source !== "string" ||
            !source.startsWith(prefix) ||
            !source.endsWith(";\n")
        )
            return null;
        const content: unknown = JSON.parse(source.slice(prefix.length, -2));
        if (
            !hasFields(content, "format", "accent", "appearance", "pages") ||
            content.format !== 1 ||
            typeof content.accent !== "string" ||
            !/^#[a-fA-F0-9]{6}$/.test(content.accent) ||
            (content.appearance !== "dark" && content.appearance !== "light") ||
            !Array.isArray(content.pages) ||
            !content.pages.length ||
            !content.pages.every(validPage)
        )
            return null;

        const manifest = parse(draft.manifest);
        const { id, name, version } = manifest;
        const design: Design = {
            id,
            name,
            version,
            accent: content.accent,
            appearance: content.appearance,
            pages: content.pages,
        };
        if (!matches(manifest, manifestFor(design))) return null;
        if (
            design.pages.some(interactivePage) &&
            [
                "live.js",
                "interactive.js",
                "requests.js",
                "interactive.css",
            ].some((path) => typeof files.get(path) !== "string")
        )
            return null;
        for (const page of design.pages)
            if (files.get(pageEntry(page.id)) !== pageHtml(page)) return null;
        return design;
    } catch {
        return null;
    }
}

export function projectFiles(
    draft: Draft,
    design: Design,
    fallback: LayoutRuntime,
): { runtime: LayoutRuntime; assets: Entry[] } {
    const generated = new Set(design.pages.map((page) => pageEntry(page.id)));
    generated.add("content.js");
    const runtime = { ...fallback };
    const assets: Entry[] = [];
    for (const file of draft.files) {
        if (generated.has(file.path)) continue;
        const key = runtimeFiles.find(([, path]) => path === file.path)?.[0];
        if (key && typeof file.data === "string") runtime[key] = file.data;
        else assets.push(file);
    }
    return { runtime, assets };
}
