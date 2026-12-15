"use client";

import { useEffect, useId, useRef, type RefObject } from "react";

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
        const quiet = window.matchMedia(
            "(prefers-reduced-motion: reduce), (prefers-reduced-transparency: reduce)",
        );
        let surface: HTMLElement | null = null;
        let frame = 0;
        let previous = window.scrollY;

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

        function scroll() {
            const top = Math.max(0, window.scrollY);
            if (top > 64 && Math.abs(top - previous) < 10) return;
            const compact =
                top > 64 &&
                top > previous &&
                !quiet.matches &&
                root.dataset.reduceMotion !== "true";
            if (root.hasAttribute("data-cloud-compact") !== compact) {
                root.toggleAttribute("data-cloud-compact", compact);
            }
            previous = top;
        }

        function release(event: PointerEvent) {
            if (event.pointerType !== "mouse") clear();
        }

        document.addEventListener("pointermove", point, { passive: true });
        document.addEventListener("pointerdown", point, { passive: true });
        document.addEventListener("pointerup", release);
        document.addEventListener("pointercancel", clear);
        root.addEventListener("pointerleave", clear);
        window.addEventListener("scroll", scroll, { passive: true });
        return () => {
            clear();
            root.removeAttribute("data-cloud-compact");
            document.removeEventListener("pointermove", point);
            document.removeEventListener("pointerdown", point);
            document.removeEventListener("pointerup", release);
            document.removeEventListener("pointercancel", clear);
            root.removeEventListener("pointerleave", clear);
            window.removeEventListener("scroll", scroll);
        };
    }, []);
    return null;
}
