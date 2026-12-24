// Shared between the visual editor and the installed extension.
const icons = {
    book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
    server: "M4 3h16q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1Zm0 11h16q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1Zm3-7.5h.2M7 17.5h.2",
    life: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-6 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM5 5l4 4m6 6 4 4M19 5l-4 4m-6 6-4 4",
    terminal: "m4 5 7 7-7 7m9-1h7",
    clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
    sparkles:
        "M10 3c1 6 2 8 8 9-6 1-7 3-8 9-1-6-2-8-8-9 6-1 7-3 8-9ZM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4",
    info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5m0-9v.3",
    warning:
        "M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 10v4m0 3v.2",
    success: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 12l3 3 6-6",
    danger: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 7v6m0 4v.2",
    image: "M3 4h18v16H3ZM3 17l5-5 4 4 4-5 5 6M8 8h.1",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    chevron: "m6 9 6 6 6-6",
    copy: "M9 9h12v12H9ZM15 6V3H3v12h3",
};

function icon(name) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute(
        "d",
        Object.hasOwn(icons, name) ? icons[name] : icons.sparkles,
    );
    svg.append(path);
    return svg;
}

function element(tag, style, text) {
    const node = document.createElement(tag);
    node.className = "vx-" + style;
    if (text) node.textContent = text;
    return node;
}

function snippet(label, text) {
    const box = element("div", "snippet");
    const header = element("div", "snippet-head");
    const copy = element("button", "copy");
    copy.type = "button";
    copy.disabled = !text;
    const caption = element("span", "caption", "Copy");
    caption.setAttribute("aria-live", "polite");
    copy.append(icon("copy"), caption);
    header.append(element("strong", "label", label), copy);

    const pre = element("pre", "code");
    const code = element("code", "command", text);
    pre.append(code);
    let timer;
    copy.addEventListener("click", async () => {
        clearTimeout(timer);
        try {
            await navigator.clipboard.writeText(text);
            caption.textContent = "Copied";
        } catch {
            // Sandboxed frames can block clipboard access. Leave the text selected.
            const range = document.createRange();
            range.selectNodeContents(code);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            caption.textContent = "Copy manually";
        }
        timer = setTimeout(() => {
            caption.textContent = "Copy";
        }, 3000);
    });
    box.append(header, pre);
    return box;
}

/** @returns {HTMLElement} */
export function renderBlock(
    block,
    instance,
    navigate,
    imageUrl,
    resolved = false,
) {
    const name = instance?.name ?? "your instance";
    const id = instance?.id ?? "—";
    const resolve = (text) =>
        resolved
            ? text
            : text.replace(/\{\{instance\.(name|id)\}\}/g, (_, field) =>
                  field === "name" ? name : id,
              );
    switch (block.type) {
        case "hero": {
            const hero = element("header", "hero");
            const tile = element("span", "tile");
            tile.append(icon(block.icon));
            hero.append(tile);
            if (block.title)
                hero.append(element("h1", "title", resolve(block.title)));
            if (block.text)
                hero.append(element("p", "subtitle", resolve(block.text)));
            return hero;
        }
        case "heading":
            return element("h2", "heading", resolve(block.text));
        case "text":
            return element("p", "text", resolve(block.text));
        case "notice": {
            const notice = element("aside", "notice");
            notice.dataset.tone = block.tone;
            notice.setAttribute("aria-label", block.tone);
            const content = element("div", "message");
            if (block.title)
                content.append(
                    element("strong", "label", resolve(block.title)),
                );
            if (block.text)
                content.append(element("p", "text", resolve(block.text)));
            notice.append(icon(block.tone), content);
            return notice;
        }
        case "button": {
            const button = element("button", "action");
            button.type = "button";
            button.disabled = !block.target;
            button.append(
                element("span", "label", resolve(block.label)),
                icon("arrow"),
            );
            button.addEventListener("click", () => navigate(block.target));
            return button;
        }
        case "snippet":
            return snippet(resolve(block.label), resolve(block.text));
        case "faq": {
            const details = element("details", "faq");
            const summary = element("summary", "question");
            summary.append(
                element("span", "label", resolve(block.title)),
                icon("chevron"),
            );
            details.append(summary, element("p", "text", resolve(block.text)));
            return details;
        }
        case "check": {
            const label = element("label", "check");
            const input = element("input", "checkbox");
            input.type = "checkbox";
            label.append(input, element("span", "task", resolve(block.text)));
            return label;
        }
        case "image": {
            const url = block.path && imageUrl(block.path);
            if (!url) {
                const placeholder = element("div", "placeholder");
                placeholder.append(icon("image"), "Choose an image");
                return placeholder;
            }
            const image = element("img", "image");
            image.alt = resolve(block.alt);
            image.src = url;
            return image;
        }
        case "divider":
            return element("hr", "divider");
        case "instance": {
            const row = element("div", "instance");
            const tile = element("span", "server");
            tile.append(icon("server"));
            row.append(
                tile,
                element("strong", "label", name),
                element("code", "id", "ID " + id),
            );
            return row;
        }
        default:
            throw new Error("Unknown extension block");
    }
}
