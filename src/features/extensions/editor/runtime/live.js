import { mount } from "./vpanel.js";
import layout from "./content.js";
import { renderPage } from "./interactive.js";

function imageUrl(path) {
    // All images belong to the same package as this module.
    const base = new URL("./", import.meta.url);
    const url = new URL(path, base);
    return url.href.startsWith(base.href) ? url.href : "";
}

mount((context, bridge) => {
    const page = layout.pages.find(
        (entry) => entry.id === document.body.dataset.page,
    );
    if (!page) throw new Error("Page not found");
    const main = document.querySelector("main.vx-paper");
    main.dataset.appearance = layout.appearance;
    main.style.setProperty("--vx-accent", layout.accent);
    const dispose = renderPage(main, page, context, bridge, imageUrl);
    window.addEventListener("pagehide", dispose, { once: true });
});
