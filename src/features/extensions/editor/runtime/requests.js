// Shared by the visual editor and the installed extension. Only createClient sends requests.
export const token = /\{\{\s*([A-Za-z_]\w*(?:\.[\w-]+)*)\s*\}\}/g;
const reserved = ["instance", "value", "inputs", "prototype"];
const maxBytes = 1_000_000;

export function lookup(data, path) {
    let value = data;
    for (const key of path.split(".")) {
        if (
            !key ||
            !value ||
            typeof value !== "object" ||
            !Object.hasOwn(value, key)
        )
            return undefined;
        value = value[key];
    }
    return value;
}

export function resolveText(text, data) {
    return text.replace(token, (_, path) => {
        const value = lookup(data, path);
        if (value == null)
            return path === "instance.name" ? "your instance" : "—";
        if (typeof value !== "object") return String(value);
        try {
            return JSON.stringify(value);
        } catch {
            return "—";
        }
    });
}

// Missing data may be fine in a caption. It must never silently change a request.
function interpolate(text, data, encode = false) {
    if (/\{\{|\}\}/.test(text.replace(token, "")))
        throw new Error("Use a variable like {{instance.id}}.");
    return text.replace(token, (_, path) => {
        if (data === null) return "sample";
        if (path.startsWith("instance.") && !data.instance)
            throw new Error(
                "Open this page from an instance to use this request.",
            );
        const value = lookup(data, path);
        if (value == null || typeof value === "object")
            throw new Error("Missing or invalid request value: " + path);
        return encode ? encodeURIComponent(String(value)) : String(value);
    });
}

function sensitive(name) {
    const key = name.toLowerCase().replace(/[-_]/g, "");
    return /authorization|authentication|auth$|^xauth|cookie|secret|token|apikey|accesskey|^x?key$|password|credential|session|signature|vpanel|bearer/.test(
        key,
    );
}

function endpoint(path, data, origin) {
    const target = interpolate(path, data, true);
    if (!/^\/(?!\/)/.test(target) || /[\\#{}\s\x00-\x1f\x7f]/.test(target))
        throw new Error(
            "Enter a path starting with /, like /invoices/{{instance.id}}.",
        );
    if (/\/(?:\.|%2e){1,2}(?:\/|$)/i.test(target.split("?")[0]))
        throw new Error("Use the full path without . or .. segments.");
    const url = new URL(target, origin);
    const local = /^(localhost|127(?:\.\d+){3}|\[::1\])$/.test(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:"))
        throw new Error("Connect an HTTPS backend.");
    if (url.origin !== origin || url.username || url.password)
        throw new Error("Use a path on the connected backend.");
    for (const key of url.searchParams.keys()) {
        if (sensitive(key))
            throw new Error("Keep credentials out of the request URL.");
    }
    return url;
}

function requestHeaders(rows, data) {
    const headers = new Headers();
    for (const row of rows) {
        const name = row.name.trim().toLowerCase();
        if (!/^[a-z][a-z0-9_-]*$/.test(name))
            throw new Error("Give each header a valid name.");
        const value = interpolate(row.value, data);
        if (sensitive(name) || /^(basic|bearer)\s/i.test(value.trim()))
            throw new Error(
                "Keep credentials out of your extension. Use vPanel sign-in instead.",
            );
        if (
            /^(sec-|proxy-|access-control-|content-|x-http-method|x-method-override)/.test(
                name,
            ) ||
            [
                "host",
                "origin",
                "referer",
                "connection",
                "transfer-encoding",
                "upgrade",
            ].includes(name)
        )
            throw new Error("This header is managed automatically.");
        if (headers.has(name))
            throw new Error("Use each header name only once.");
        if (/[^\x20-\x7e]/.test(value))
            throw new Error("Use plain text on one line for header values.");
        headers.set(name, value);
    }
    return headers;
}

function parseJson(text, field) {
    try {
        return JSON.parse(text);
    } catch {
        throw new Error("Enter valid JSON for the " + field + ".");
    }
}

function requestBody(block, data) {
    if (!block.body?.trim()) return undefined;
    if (block.method === "GET")
        throw new Error("Use query parameters instead of a body for GET.");
    // Replace values after parsing so quotes and newlines in user input remain data.
    return JSON.stringify(
        parseJson(block.body, "request body"),
        (key, value) => {
            if (key.includes("{{"))
                throw new Error("Use variables in JSON string values only.");
            return typeof value === "string" ? interpolate(value, data) : value;
        },
    );
}

function prepare(block, data, origin) {
    if (
        typeof block.name !== "string" ||
        !/^[A-Za-z_]\w*$/.test(block.name) ||
        reserved.includes(block.name) ||
        Object.hasOwn(Object.prototype, block.name)
    )
        throw new Error(
            "Use a unique variable name like invoice, starting with a letter or underscore.",
        );
    if (!["GET", "POST", "PUT", "PATCH", "DELETE"].includes(block.method))
        throw new Error("Choose a supported request method.");
    if (!["click", "load", "input"].includes(block.trigger))
        throw new Error("Choose when to send the request.");
    if (block.trigger !== "click" && block.method !== "GET")
        throw new Error(
            "Use GET for automatic requests or trigger this request with a button.",
        );
    for (const text of [
        block.path,
        ...block.headers.map((h) => h.value),
        block.body,
    ]) {
        for (const [, path] of text.matchAll(token)) {
            const source = path.split(".")[0];
            if (source === block.name)
                throw new Error(
                    "A request can’t use its own response as input.",
                );
            if (block.trigger === "load" && source !== "instance")
                throw new Error(
                    "Page load runs before inputs or responses are available. Choose Button for this request.",
                );
        }
    }
    const url = endpoint(block.path, data, origin);
    const headers = requestHeaders(block.headers, data);
    const body = requestBody(block, data);
    if (body !== undefined) headers.set("Content-Type", "application/json");
    return { url, headers, body };
}

// Preview the exact path and body without creating credentials or sending a request.
export function previewRequest(block, data) {
    const { url, headers, body } = prepare(
        block,
        data,
        "https://example.invalid",
    );
    if (block.authorize) headers.set("X-vPanel-Code", "[one-time code]");
    return {
        method: block.method,
        path: url.pathname + url.search,
        headers: Object.fromEntries(headers),
        body,
    };
}

export function requestProblem(block) {
    try {
        prepare(block, null, "https://example.invalid");
        if (block.sample?.trim()) parseJson(block.sample, "sample response");
    } catch (error) {
        return error.message;
    }
}

async function readJson(response) {
    if (response.status === 204) return null;
    if (!response.ok || !response.body) {
        await response.body?.cancel();
        throw new Error("Request failed (HTTP " + response.status + ").");
    }
    // Enforce the limit on decoded bytes even for compressed or streaming responses.
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let text = "";
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) {
            await reader.cancel();
            throw new Error("The response exceeds 1 MB.");
        }
        text += decoder.decode(value, { stream: true });
    }
    return parseJson(text + decoder.decode(), "response");
}

export function createClient(context, authorize) {
    // The bridge accepts one sign-in request at a time. HTTP calls can still overlap.
    let queue = Promise.resolve();
    return async (block, data, signal) => {
        if (context.preview || !context.apiUrl)
            throw new Error("Connect a backend to run this request.");
        const deadline = AbortSignal.timeout(30000);
        const active = signal ? AbortSignal.any([signal, deadline]) : deadline;
        active.throwIfAborted();
        const { url, headers, body } = prepare(
            block,
            data ?? {},
            context.apiUrl,
        );
        if (block.authorize) {
            const code = queue.then(() => {
                active.throwIfAborted();
                return authorize();
            });
            queue = code.catch(() => {});
            // Cancel this caller promptly, but leave the bridge queue locked until it replies.
            const cancelled = new Promise((_, reject) => {
                active.addEventListener("abort", () => reject(active.reason), {
                    once: true,
                });
            });
            const value = await Promise.race([code, cancelled]);
            if (!value) throw new Error("Sign-in failed.");
            headers.set("X-vPanel-Code", value);
        }
        active.throwIfAborted();
        const response = await fetch(url, {
            method: block.method,
            headers,
            body,
            signal: active,
            credentials: "omit",
            redirect: "error",
            referrerPolicy: "no-referrer",
            cache: "no-store",
        });
        return readJson(response);
    };
}
