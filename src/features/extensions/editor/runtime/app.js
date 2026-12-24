import { mount } from "./vpanel.js";
import layout from "./content.js";
import { renderBlock } from "./blocks.js";

function imageUrl(path) {
    // All images belong to the same package as this module.
    const base = new URL("./", import.meta.url);
    const url = new URL(path, base);
    return url.href.startsWith(base.href) ? url.href : "";
}

mount(({ instance }, { navigate }) => {
    const page = layout.pages.find(
        (entry) => entry.id === document.body.dataset.page,
    );
    if (!page) throw new Error("Page not found");
    const main = document.querySelector("main.vx-paper");
    main.dataset.appearance = layout.appearance;
    main.style.setProperty("--vx-accent", layout.accent);
    const blocks = page.blocks.map((block) => {
        const wrapper = document.createElement("div");
        wrapper.className = "vx-block";
        wrapper.append(renderBlock(block, instance, navigate, imageUrl));
        return wrapper;
    });
    main.replaceChildren(...blocks);
});
