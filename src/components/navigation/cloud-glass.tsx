"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import type { Section } from "./links";

// The red and green channels of a displacement map offset the backdrop's
// horizontal and vertical samples. A flat center keeps the labels readable.
function capsuleMap(width: number, height: number) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const pixels = context.createImageData(width, height);
    const radius = height / 2;
    const rim = Math.min(14, radius * 0.6);

    for (let y = 0; y < height; y++) {
        const dy = y + 0.5 - radius;
        for (let x = 0; x < width; x++) {
            const dx =
                x + 0.5 - Math.max(radius, Math.min(width - radius, x + 0.5));
            const length = Math.hypot(dx, dy);
            const edge = Math.max(0, Math.min(1, (radius - length) / rim));
            const bend = (124 * (1 - edge) ** 2) / Math.max(1, length);
            const index = 4 * (y * width + x);
            pixels.data[index] = 128 - dx * bend;
            pixels.data[index + 1] = 128 - dy * bend;
            pixels.data[index + 3] = 255;
        }
    }

    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL();
}

export function NavigationLens({
    target,
}: {
    target: RefObject<HTMLElement | null>;
}) {
    const id = useId();
    const image = useRef<SVGFEImageElement>(null);

    useEffect(() => {
        const node = target.current;
        const map = image.current;
        if (!node || !map || !CSS.supports("backdrop-filter", "url(#lens)"))
            return;
        // Regenerate once after a resize or dock animation settles.
        let timer = 0;
        const resize = new ResizeObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const width = node.offsetWidth;
                const height = node.offsetHeight;
                if (!width || !height || width < height) return;
                const source = capsuleMap(width, height);
                if (!source) return;
                map.setAttribute("href", source);
                node.style.setProperty("--lens", "url(#" + id + ")");
            }, 100);
        });
        resize.observe(node);
        return () => {
            resize.disconnect();
            window.clearTimeout(timer);
            node.style.removeProperty("--lens");
        };
    }, [id, target]);

    return (
        <svg
            width="0"
            height="0"
            aria-hidden="true"
            focusable="false"
            style={{ position: "absolute" }}
        >
            <defs>
                <filter
                    id={id}
                    x="0%"
                    y="0%"
                    width="100%"
                    height="100%"
                    colorInterpolationFilters="sRGB"
                >
                    <feImage
                        ref={image}
                        x="0"
                        y="0"
                        width="100%"
                        height="100%"
                        preserveAspectRatio="none"
                        result="rim"
                    />
                    <feDisplacementMap
                        in="SourceGraphic"
                        in2="rim"
                        scale="28"
                        xChannelSelector="R"
                        yChannelSelector="G"
                    />
                </filter>
            </defs>
        </svg>
    );
}

const quietMedia =
    "(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce)";

export function useCloudNavigationScroll(
    target: RefObject<HTMLElement | null>,
    section: Section | null,
    mobile: boolean,
) {
    useEffect(() => {
        const nav = target.current;
        if (!section || !nav) return;
        if (mobile) return trackBottomDock();
        return trackTopBar(nav);
    }, [target, section, mobile]);
}

function trackTopBar(nav: HTMLElement) {
    const bar = nav.parentElement;
    const header = bar?.closest(".panel-frame")?.querySelector(".app-header");
    if (!bar || !header) return;

    const nativeScroll =
        CSS.supports("animation-timeline: scroll(root block)") &&
        CSS.supports("animation-range: 0px 80px");
    const distance = 80;
    let start = 0;

    // Older browsers follow the same range directly, without a timed transition.
    const updateProgress = () => {
        const progress = Math.max(
            0,
            Math.min(1, (window.scrollY - start) / distance),
        );
        nav.style.setProperty("--cloud-nav-progress", String(progress));
    };

    // Workspace tabs can share a row with the header. Measure only when
    // the layout changes and let the browser handle scrolling when possible.
    const resize = new ResizeObserver(() => {
        const style = getComputedStyle(bar);
        const stickyAt =
            header.getBoundingClientRect().bottom +
            window.scrollY +
            parseFloat(style.marginTop) -
            parseFloat(style.top);
        start = Math.max(0, stickyAt - 32);
        if (nativeScroll) {
            nav.style.setProperty(
                "--cloud-nav-range",
                `${start}px ${start + distance}px`,
            );
        } else {
            updateProgress();
        }
    });
    resize.observe(header);
    if (!nativeScroll)
        window.addEventListener("scroll", updateProgress, { passive: true });

    return () => {
        resize.disconnect();
        window.removeEventListener("scroll", updateProgress);
        nav.style.removeProperty("--cloud-nav-range");
        nav.style.removeProperty("--cloud-nav-progress");
    };
}

function trackBottomDock() {
    const root = document.documentElement;
    const quiet = window.matchMedia(quietMedia);
    let previous = window.scrollY;

    const update = () => {
        const top = Math.max(0, window.scrollY);
        if (quiet.matches || root.dataset.reduceMotion === "true") {
            root.removeAttribute("data-cloud-compact");
        } else {
            if (top > 64 && Math.abs(top - previous) < 10) return;
            root.toggleAttribute(
                "data-cloud-compact",
                top > 64 && top > previous,
            );
        }
        previous = top;
    };

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("vertex-motion-change", update);
    quiet.addEventListener("change", update);
    return () => {
        window.removeEventListener("scroll", update);
        window.removeEventListener("vertex-motion-change", update);
        quiet.removeEventListener("change", update);
        root.removeAttribute("data-cloud-compact");
    };
}

const litSurfaces = [
    ".section-navigation",
    ".section-switcher",
    ".panel-search",
    ".profile-trigger",
    ".account-return",
    ".look-bar",
    "[data-slot=button]",
].join(",");

// Event delegation includes Radix portals without putting pointer events into
// React state. Only the element under the pointer gets a moving reflection.
export function CloudLighting() {
    useEffect(() => {
        const root = document.documentElement;
        const quiet = window.matchMedia(quietMedia);
        let surface: HTMLElement | null = null;
        let frame = 0;

        function clear() {
            cancelAnimationFrame(frame);
            surface?.style.removeProperty("--light-x");
            surface?.style.removeProperty("--light-y");
            surface = null;
        }

        function point(event: PointerEvent) {
            if (quiet.matches || root.dataset.reduceMotion === "true") return;
            const next =
                event.target instanceof Element
                    ? event.target.closest<HTMLElement>(litSurfaces)
                    : null;
            if (surface !== next) clear();
            if (!next) return;
            surface = next;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const box = next.getBoundingClientRect();
                next.style.setProperty(
                    "--light-x",
                    event.clientX - box.left + "px",
                );
                next.style.setProperty(
                    "--light-y",
                    event.clientY - box.top + "px",
                );
            });
        }

        function release(event: PointerEvent) {
            if (event.pointerType !== "mouse") clear();
        }

        document.addEventListener("pointermove", point, { passive: true });
        document.addEventListener("pointerdown", point, { passive: true });
        document.addEventListener("pointerup", release);
        document.addEventListener("pointercancel", clear);
        root.addEventListener("pointerleave", clear);
        return () => {
            clear();
            document.removeEventListener("pointermove", point);
            document.removeEventListener("pointerdown", point);
            document.removeEventListener("pointerup", release);
            document.removeEventListener("pointercancel", clear);
            root.removeEventListener("pointerleave", clear);
        };
    }, []);
    return null;
}
