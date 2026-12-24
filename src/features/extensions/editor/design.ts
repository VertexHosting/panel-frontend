import {
    BookOpen,
    Server,
    LifeBuoy,
    SquareTerminal,
    Clock,
    Sparkles,
    Type,
    AlignLeft,
    Info,
    MousePointerClick,
    Copy,
    CircleHelp,
    ListChecks,
    Image,
    Minus,
    ServerCog,
    Globe,
    TextCursorInput,
} from "lucide-react";
import { interactivePage, type Block, type Design, type Page } from "./visual";
import { slug, type Entry } from "./package";
import presets from "./templates.json";
import { actionIssue, newRequest, uniqueName } from "./actions";

export const sampleInstance = { id: "46", name: "Web server" };

export const icons = {
    book: BookOpen,
    server: Server,
    life: LifeBuoy,
    terminal: SquareTerminal,
    clock: Clock,
    sparkles: Sparkles,
};
export const templates = presets as {
    name: string;
    description: string;
    icon: keyof typeof icons | "plus";
    accent: string;
    pages: Page[];
}[];

export const blockTypes = {
    hero: { label: "Banner", icon: Sparkles },
    heading: { label: "Heading", icon: Type },
    text: { label: "Text", icon: AlignLeft },
    button: { label: "Page button", icon: MousePointerClick },
    request: { label: "HTTP request", icon: Globe },
    field: { label: "Text input", icon: TextCursorInput },
    notice: { label: "Notice", icon: Info },
    faq: { label: "Question", icon: CircleHelp },
    snippet: { label: "Copy field", icon: Copy },
    instance: { label: "Instance details", icon: ServerCog },
    check: { label: "Checklist item", icon: ListChecks },
    image: { label: "Image", icon: Image },
    divider: { label: "Divider", icon: Minus },
};

export function newBlock(
    type: Block["type"],
    target: string,
    blocks: Block[],
): Block {
    switch (type) {
        case "request":
            return newRequest(uniqueName(blocks, "status"));
        case "field":
            return {
                type,
                name: uniqueName(blocks, "message"),
                label: "Message",
                placeholder: "Enter a message",
                required: true,
            };
        case "hero":
            return { type, title: "Welcome", text: "", icon: "sparkles" };
        case "heading":
            return { type, text: "New section" };
        case "text":
            return { type, text: "Add your message here." };
        case "notice":
            return { type, title: "Good to know", text: "", tone: "info" };
        case "button":
            return { type, label: "Learn more", target };
        case "snippet":
            return { type, label: "Copy this command", text: "uptime" };
        case "faq":
            return {
                type,
                title: "How does it work?",
                text: "Write your answer here.",
            };
        case "check":
            return { type, text: "New task" };
        case "image":
            return { type, path: "", alt: "" };
        case "instance":
            return { type };
        case "divider":
            return { type };
    }
}

export function nameToId(name: string) {
    const safe = name
        .trim()
        .normalize("NFKD")
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 72)
        .replace(/^-|-$/g, "");
    return "local." + (safe || "extension");
}

export function startDesign(template: (typeof templates)[number]): Design {
    const name = template.icon === "plus" ? "My extension" : template.name;
    return {
        name,
        id: nameToId(name),
        version: "1.0.0",
        accent: template.accent,
        appearance: "dark",
        pages: template.pages,
    };
}

export function addPage(pages: Page[], assets: Entry[], original?: Page): Page {
    let n = pages.length + 1;
    while (
        pages.some((p) => p.id === "page-" + n) ||
        assets.some((file) => file.path === "page-page-" + n + ".html")
    )
        n++;
    const id = "page-" + n;
    if (original)
        return {
            ...original,
            id,
            title: original.title.slice(0, 75) + " copy",
        };
    return {
        id,
        title: "Page " + n,
        sidebar: true,
        action: false,
        card: false,
        blocks: [],
    };
}

export function blockTitle(block: Block) {
    if (block.type === "request") return block.method + " " + block.path;
    if ("title" in block) return block.title;
    if ("label" in block) return block.label;
    if ("text" in block) return block.text;
    if (block.type === "image") return block.alt || block.path;
    return "";
}

export type Issue = {
    message: string;
    page?: string;
    index?: number;
    placement?: boolean;
};
function blockProblem(block: Block, pages: Page[], assets: Entry[]) {
    switch (block.type) {
        case "hero":
        case "notice":
            if (!block.title.trim() && !block.text.trim())
                return "Add a title or a message.";
            break;
        case "image":
            if (!assets.some((f) => f.path === block.path))
                return "Choose an image.";
            break;
        case "button":
            if (!block.label.trim()) return "Give the button a label.";
            if (!pages.some((p) => p.id === block.target))
                return "Choose a destination page.";
            break;
        case "faq":
            if (!block.title.trim() || !block.text.trim())
                return "Enter a question and an answer.";
            break;
        case "check":
        case "text":
        case "heading":
        case "snippet":
            if (!block.text.trim()) return "Enter some text.";
            break;
    }
}

export function designIssue(
    design: Design,
    assets: Entry[],
): Issue | undefined {
    if (
        !design.name.trim() ||
        design.name.length > 80 ||
        /\p{Cc}/u.test(design.name)
    )
        return { message: "Enter an extension name up to 80 characters." };
    if (!slug.test(design.id) || !slug.test(design.version))
        return {
            message:
                "Use lowercase letters, digits, dots and dashes for the ID and version. Start with a letter or digit.",
        };
    // Start from every placement, then follow page buttons. A cycle of hidden pages is still unreachable.
    const reachable = new Set(
        design.pages
            .filter((p) => p.sidebar || p.action || p.card)
            .map((p) => p.id),
    );
    const pages = new Map(design.pages.map((page) => [page.id, page]));
    for (const id of reachable) {
        for (const block of pages.get(id)?.blocks ?? []) {
            if (block.type === "button") reachable.add(block.target);
        }
    }
    for (const page of design.pages) {
        const name = page.title.trim();
        if (!name || page.title.length > 80 || /\p{Cc}/u.test(page.title))
            return {
                page: page.id,
                message: "Give every page a title up to 80 characters.",
                placement: true,
            };
        if (!reachable.has(page.id))
            return {
                page: page.id,
                message:
                    "Choose where “" +
                    name +
                    "” appears or link to it from another page.",
                placement: true,
            };
        if (!page.blocks.some((b) => b.type !== "divider"))
            return { page: page.id, message: "Add content to “" + name + "”." };
        const dynamic = interactivePage(page);
        for (const [index, block] of page.blocks.entries()) {
            const problem =
                blockProblem(block, design.pages, assets) ??
                (dynamic ? actionIssue(page, index) : undefined);
            if (problem)
                return {
                    page: page.id,
                    index,
                    message:
                        name +
                        " · " +
                        blockTypes[block.type].label +
                        " — " +
                        problem,
                };
        }
    }
}
