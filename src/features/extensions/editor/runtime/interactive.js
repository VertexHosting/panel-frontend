import { renderBlock } from "./blocks.js";
import {
    createClient,
    lookup,
    requestProblem,
    previewRequest,
    resolveText,
} from "./requests.js";

function element(type, style, text = "") {
    const node = document.createElement(type);
    node.className = "vx-" + style;
    node.textContent = text;
    if (type === "button") node.type = "button";
    return node;
}

function pageData(page, instance) {
    const inputs = Object.create(null);
    for (const block of page.blocks) {
        if (block.type === "field") inputs[block.name] = "";
    }
    return { __proto__: null, instance, inputs, value: "" };
}

function sample(block) {
    return block.sample?.trim() ? JSON.parse(block.sample) : null;
}

function visible(condition, states, data) {
    if (!condition) return true;
    const { source, when, path, value } = condition;
    const state = states.get(source);
    if (when !== "equals" && when !== "exists") return state === when;
    if (state !== "success") return false;
    const field = path ? lookup(data[source], path) : data[source];
    if (field == null) return false;
    return (
        when === "exists" ||
        (typeof field !== "object" && String(field) === value)
    );
}

function textField(parent, block) {
    const label = element("label", "field");
    const title = element("span", "field-label");
    const input = element("input", "field-input");
    input.type = block.type === "request" ? "search" : "text";
    input.autocomplete = "off";
    input.required = !!block.required;
    label.append(title, input);
    parent.append(label);
    return {
        input,
        update(data) {
            title.textContent = resolveText(block.label, data) || block.name;
            input.placeholder = resolveText(block.placeholder, data);
        },
    };
}

function requestView(parent, block) {
    const box = element("div", "request");
    const message = element("div", "response");
    message.setAttribute("role", "status");
    const button = element("button", "action");
    const prompt = element("div", "prompt");
    const question = element("p", "prompt-question");
    const cancel = element("button", "cancel", "Cancel");
    const accept = element("button", "action", "Confirm");
    prompt.append(question, cancel, accept);
    const field = block.trigger === "input" ? textField(box, block) : null;
    box.append(button, prompt, message);
    parent.append(box);
    const view = {
        button,
        prompt,
        cancel,
        accept,
        input: field?.input,
        state: "idle",
        confirming: false,
        update(data) {
            const values = { ...data, value: field?.input.value ?? "" };
            const running = view.state === "loading";
            const retry =
                block.trigger === "load" &&
                (view.state === "error" ||
                    (view.started && view.state === "idle"));
            field?.update(values);
            button.hidden =
                view.confirming || (block.trigger !== "click" && !retry);
            button.disabled = running;
            button.textContent = retry
                ? view.state === "error"
                    ? "Try again"
                    : "Refresh"
                : resolveText(block.label, values) || "Run";
            button.dataset.danger = accept.dataset.danger = String(
                block.method === "DELETE",
            );
            prompt.hidden = !view.confirming;
            if (view.confirming)
                question.textContent = resolveText(block.confirm, values);
            let text = "";
            if (running) text = block.loading || "Loading…";
            if (view.state === "error")
                text =
                    view.problem ||
                    block.error ||
                    "Couldn't complete the request.";
            if (view.state === "success") text = block.result;
            message.dataset.state = view.state;
            message.textContent = resolveText(text || "", values);
            message.hidden = !message.textContent;
            box.hidden =
                !field && button.hidden && prompt.hidden && message.hidden;
        },
    };
    return view;
}

// Leave controls in place while other blocks change. Only replace ordinary
// content when its displayed values change, preserving its local interaction.
function contentView(parent, block, navigate, imageUrl) {
    let previous;
    return {
        update(data) {
            const resolved = { ...block };
            for (const key of ["title", "label", "text", "alt"]) {
                if (typeof block[key] === "string")
                    resolved[key] = resolveText(block[key], data);
            }
            if (
                previous &&
                ["title", "label", "text", "alt"].every(
                    (key) => previous[key] === resolved[key],
                )
            )
                return;
            previous = resolved;
            const old = parent.firstElementChild;
            const node = renderBlock(
                resolved,
                data.instance,
                navigate,
                imageUrl,
                true,
            );
            const focused = old?.contains(document.activeElement);
            if (old && block.type === "faq") node.open = old.open;
            if (old && block.type === "check")
                node.querySelector("input").checked =
                    old.querySelector("input").checked;
            parent.replaceChildren(node);
            if (focused) {
                const control = node.matches("button")
                    ? node
                    : node.querySelector("input,summary,button");
                control?.focus({ preventScroll: true });
            }
        },
    };
}

function createView(parent, block, navigate, imageUrl) {
    if (block.type === "field") return textField(parent, block);
    if (block.type === "request") return requestView(parent, block);
    return contentView(parent, block, navigate, imageUrl);
}

// The canvas renders one block at a time. Parse each example only once per page revision.
const samples = new WeakMap();
function exampleResponses(page) {
    if (samples.has(page)) return samples.get(page);
    const responses = Object.create(null);
    for (const item of page.blocks) {
        if (
            item.type !== "request" ||
            ["instance", "inputs", "value"].includes(item.name)
        )
            continue;
        try {
            responses[item.name] = sample(item);
        } catch {
            // Incomplete JSON is expected while typing in the editor.
        }
    }
    samples.set(page, responses);
    return responses;
}

/** @returns {HTMLElement} */
export function renderExample(block, page, instance, navigate, imageUrl) {
    const data = Object.assign(
        pageData(page, instance),
        exampleResponses(page),
    );
    const parent = element("div", "example");
    const view = createView(parent, block, navigate, imageUrl);
    view.state = "success";
    view.update(data);
    const node = parent.firstElementChild;
    if (node.hidden)
        return element("small", "request-hint", block.label || "Load data");
    return node;
}

function referencedInputs(block) {
    const names = new Set();
    for (const text of [
        block.path,
        block.body || "",
        ...block.headers.map((h) => h.value),
    ]) {
        for (const match of text.matchAll(/\{\{\s*inputs\.([\w-]+)\s*\}\}/g))
            names.add(match[1]);
    }
    return names;
}

function simulate(block, signal, fail) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            try {
                if (fail) throw new Error();
                resolve(sample(block));
            } catch (error) {
                reject(error);
            }
        }, 500);
        signal.addEventListener(
            "abort",
            () => {
                clearTimeout(timer);
                reject(signal.reason);
            },
            { once: true },
        );
    });
}

export function renderPage(
    main,
    page,
    context,
    { navigate, authorize },
    imageUrl,
    mode = "live",
) {
    const data = pageData(page, context.instance);
    const preview = context.preview === true || mode !== "live";
    const send = preview ? null : createClient(context, authorize);
    const states = new Map();
    const fields = new Map();
    const entries = page.blocks.map((block) => {
        const wrapper = element("div", "block");
        const view = createView(wrapper, block, navigate, imageUrl);
        if (block.type === "field") fields.set(block.name, view.input);
        return { block, wrapper, view };
    });
    const actions = entries.filter((entry) => entry.block.type === "request");
    let disposed = false;

    function refresh() {
        for (const { block, view } of actions)
            states.set(block.name, view.state);
        for (const [name, field] of fields) {
            // A write can already have reached the server. Keep its values stable until it finishes.
            field.readOnly = actions.some(
                ({ block, view }) =>
                    block.method !== "GET" &&
                    view.state === "loading" &&
                    view.references.has(name),
            );
        }
        for (const entry of entries) {
            const { block, view, wrapper } = entry;
            wrapper.hidden = !visible(block.visible, states, data);
            if (wrapper.hidden) {
                view.confirming = false;
                continue;
            }
            view.update(data);
            if (block.type !== "request") continue;
            wrapper.hidden = wrapper.firstElementChild.hidden;
            if (block.trigger === "load" && !view.started) {
                view.started = true;
                queueMicrotask(() => run(entry));
            }
        }
    }

    function reset(entry) {
        const { block, view } = entry;
        clearTimeout(view.timer);
        view.controller?.abort();
        view.confirming = false;
        view.problem = "";
        view.state = "idle";
        if (!["instance", "inputs", "value"].includes(block.name))
            delete data[block.name];
    }

    async function run(entry) {
        const { block, view } = entry;
        if (
            disposed ||
            view.state === "loading" ||
            !visible(block.visible, states, data)
        )
            return;
        if (preview) context.onRequest?.(undefined);
        const confirmed = view.confirming;
        view.confirming = false;
        const problem = preview ? requestProblem(block) : undefined;
        if (
            problem ||
            (block.method !== "GET" && block.trigger !== "click") ||
            (block.method === "DELETE" && !block.confirm?.trim())
        ) {
            reset(entry);
            view.state = "error";
            view.problem =
                problem ||
                "Check this action’s trigger and confirmation settings.";
            refresh();
            return;
        }
        for (const name of view.references) {
            const input = fields.get(name);
            if (input?.required && !input.value.trim()) {
                reset(entry);
                view.state = "error";
                view.problem =
                    "Complete the required field “" +
                    (input.closest("label")?.textContent || name) +
                    "” first.";
                refresh();
                input.focus();
                input.setAttribute("aria-invalid", "true");
                return;
            }
        }
        if (!confirmed && block.trigger === "click" && block.confirm?.trim()) {
            view.confirming = true;
            refresh();
            view.cancel.focus();
            return;
        }

        reset(entry);
        const controller = new AbortController();
        const { signal } = controller;
        view.controller = controller;
        view.state = "loading";
        const values = {
            ...data,
            inputs: { ...data.inputs },
            value: view.input?.value ?? "",
        };
        if (preview) {
            try {
                const sampleRequest = previewRequest(block, values);
                context.onRequest?.(sampleRequest);
            } catch (error) {
                reset(entry);
                view.state = "error";
                view.problem = error.message;
                refresh();
                return;
            }
        }
        refresh();
        try {
            const result = preview
                ? await simulate(block, signal, mode === "error")
                : await send(block, values, signal);
            if (signal.aborted) return;
            data[block.name] = result;
            view.state = "success";
        } catch {
            if (signal.aborted) return;
            view.state = "error";
            if (!preview && !context.apiUrl)
                view.problem = "This extension needs a connected backend.";
        }
        view.controller = null;
        refresh();
    }

    for (const [name, field] of fields) {
        field.oninput = () => {
            field.removeAttribute("aria-invalid");
            data.inputs[name] = field.value;
            for (const entry of actions) {
                if (!entry.view.references.has(name)) continue;
                if (
                    entry.view.state !== "loading" ||
                    entry.block.method === "GET"
                )
                    reset(entry);
            }
            refresh();
        };
    }
    for (const entry of actions) {
        const { block, view } = entry;
        view.references = referencedInputs(block);
        view.button.onclick = view.accept.onclick = () => run(entry);
        view.cancel.onclick = () => {
            view.confirming = false;
            refresh();
            view.button.focus();
        };
        view.prompt.onkeydown = (event) => {
            if (event.key === "Escape") view.cancel.click();
        };
        if (view.input) {
            view.input.oninput = (event) => {
                reset(entry);
                refresh();
                if (view.input.value.trim() && !event.isComposing)
                    view.timer = setTimeout(() => run(entry), 350);
            };
        }
    }
    main.replaceChildren(...entries.map((entry) => entry.wrapper));
    refresh();
    return () => {
        disposed = true;
        for (const entry of actions) reset(entry);
        main.replaceChildren();
    };
}
