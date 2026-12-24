import type { Block, Page } from "./visual";
import { requestProblem, token as variableToken } from "./runtime/requests";

export const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type RequestBlock = {
    type: "request";
    name: string;
    method: (typeof methods)[number];
    trigger: "load" | "click" | "input";
    label: string;
    placeholder: string;
    path: string;
    headers: { name: string; value: string }[];
    body: string;
    authorize: boolean;
    sample: string;
    result: string;
    loading: string;
    error: string;
    confirm: string;
};
export type FieldBlock = {
    type: "field";
    name: string;
    label: string;
    placeholder: string;
    required: boolean;
};
export const conditions = {
    success: "Request succeeds",
    loading: "Request is loading",
    error: "Request fails",
    idle: "Before the request runs",
    equals: "A field equals…",
    exists: "A field has a value",
};
export type Visibility = {
    source: string;
    when: keyof typeof conditions;
    path: string;
    value: string;
};
export type NamedBlock = RequestBlock | FieldBlock;

export function isNamed(block: Block): block is Block & NamedBlock {
    return block.type === "request" || block.type === "field";
}
export function pageRequests(page: Page) {
    return page.blocks.filter(
        (b): b is Block & RequestBlock => b.type === "request",
    );
}

export function variableProblem(page: Page, index: number, name: string) {
    if (
        !/^[a-zA-Z_][a-zA-Z_0-9]{0,47}$/.test(name) ||
        ["instance", "value", "inputs", "prototype"].includes(name) ||
        Object.hasOwn(Object.prototype, name)
    ) {
        return "Choose a variable like status or order_id. Start with a letter and use up to 48 characters.";
    }
    if (
        page.blocks.some((b, i) => i !== index && isNamed(b) && b.name === name)
    )
        return "That variable is already in use on this page.";
}

export function uniqueName(blocks: Block[], base: string) {
    let name = base;
    let suffix = 2;
    while (blocks.some((b) => isNamed(b) && b.name === name))
        name = base + suffix++;
    return name;
}

export function newRequest(name: string): RequestBlock {
    return {
        type: "request",
        name,
        method: "GET",
        trigger: "click",
        label: "Check status",
        placeholder: "Search…",
        path: "/status",
        headers: [],
        body: "",
        authorize: false,
        sample: '{\n  "message": "All systems operational",\n  "online": true\n}',
        result: "{{" + name + ".message}}",
        loading: "Loading…",
        error: "Couldn’t load the result. Try again.",
        confirm: "",
    };
}

// Keep incomplete edits readable. Check names, references and JSON separately before export.
function matches(value: unknown, shape: Record<string, unknown>): boolean {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    return (
        Object.keys(value).length === Object.keys(shape).length &&
        Object.entries(shape).every(
            ([key, expected]) =>
                Object.hasOwn(value, key) &&
                typeof (value as Record<string, unknown>)[key] ===
                    typeof expected,
        )
    );
}
export function validAction(block: Record<string, unknown>) {
    if (block.type === "field")
        return matches(block, {
            type: "",
            name: "",
            label: "",
            placeholder: "",
            required: false,
        });
    return (
        matches(block, newRequest("")) &&
        methods.some((method) => method === block.method) &&
        ["click", "load", "input"].some(
            (trigger) => trigger === block.trigger,
        ) &&
        Array.isArray(block.headers) &&
        block.headers.every((header) =>
            matches(header, { name: "", value: "" }),
        )
    );
}
export function validVisibility(value: unknown) {
    return (
        matches(value, { source: "", when: "", path: "", value: "" }) &&
        Object.hasOwn(conditions, (value as Visibility).when)
    );
}

// Only template-bearing fields are rewritten. Sample JSON and static page IDs stay untouched.
function replaceTokens(
    block: Block,
    replace: (value: string) => string,
): Block {
    const next = { ...block };
    for (const key of [
        "label",
        "title",
        "text",
        "alt",
        "placeholder",
        "path",
        "body",
        "result",
        "confirm",
        "loading",
        "error",
    ] as const) {
        if (key === "path" && next.type !== "request") continue;
        if (key in next) {
            const record = next as Partial<Record<typeof key, string>>;
            record[key] = replace(record[key]!);
        }
    }
    if (next.type === "request")
        next.headers = next.headers.map((h) => ({
            ...h,
            value: replace(h.value),
        }));
    return next;
}

export function renameReferences(
    block: Block,
    from: NamedBlock,
    name: string,
): Block {
    const prefix = from.type === "field" ? "inputs." : "";
    const old = prefix + from.name;
    const updated = replaceTokens(block, (text) =>
        text.replace(variableToken, (token: string, path: string) =>
            path === old || path.startsWith(old + ".")
                ? "{{" + prefix + name + path.slice(old.length) + "}}"
                : token,
        ),
    );
    if (from.type === "request" && updated.visible?.source === from.name)
        updated.visible = { ...updated.visible, source: name };
    return updated;
}

export function actionIssue(page: Page, index: number) {
    const block = page.blocks[index];
    if (isNamed(block)) {
        const problem = variableProblem(page, index, block.name);
        if (problem) return problem;
        if (block.type === "field" && !block.label.trim())
            return "Give the input a label.";
        if (block.type === "request") {
            if (block.trigger !== "load" && !block.label.trim())
                return "Give this control a label.";
            if (
                block.trigger === "input" &&
                !/\{\{\s*value\s*\}\}/.test(block.path)
            )
                return "Insert the typed value in the path with {{value}}.";
            if (block.method === "DELETE" && !block.confirm.trim())
                return "Add a confirmation message for deletion.";
            const issue = requestProblem(block);
            if (issue) return issue;
        }
    }
    const show = block.visible;
    if (show) {
        if (
            !pageRequests(page).some(
                (b) => b !== block && b.name === show.source,
            )
        )
            return "Choose an existing request under Visibility.";
        if (block.type === "request" && block.trigger === "load")
            return "Automatic requests cannot have a visibility rule.";
    }
    const requests = new Set(pageRequests(page).map((b) => b.name));
    const inputs = new Set(
        page.blocks.filter((b) => b.type === "field").map((b) => b.name),
    );
    let missing = "";
    replaceTokens(block, (text) => {
        for (const [token, path] of text.matchAll(variableToken)) {
            const [root, field] = path.split(".");
            if (
                path === "instance.name" ||
                path === "instance.id" ||
                requests.has(root)
            )
                continue;
            if (
                path === "value" &&
                block.type === "request" &&
                block.trigger === "input"
            )
                continue;
            if (root === "inputs" && inputs.has(field)) continue;
            missing = token;
        }
        return text;
    });
    if (missing)
        return "Check " + missing + ". Its source is missing on this page.";
}

// Offer a bounded set of copyable paths, including fields inside arrays.
export function sampleFields(request: RequestBlock) {
    const paths: string[] = [];
    let budget = 120;
    function collect(value: unknown, path: string, depth: number) {
        if (--budget < 0 || depth > 6) return;
        if (value && typeof value === "object") {
            for (const key of Object.keys(value)) {
                if (budget <= 0 || paths.length >= 24) break;
                if (
                    !/^[\w-]+$/.test(key) ||
                    Object.hasOwn(Object.prototype, key)
                )
                    continue;
                collect(
                    (value as Record<string, unknown>)[key],
                    path + "." + key,
                    depth + 1,
                );
            }
        } else paths.push(path);
    }
    try {
        collect(JSON.parse(request.sample), request.name, 0);
    } catch {
        return [];
    }
    return paths;
}
