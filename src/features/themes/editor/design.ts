import { labels, type Color, type Swatches } from "./palette";

export const fonts = {
    rounded: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif',
    modern: 'system-ui, "Segoe UI", sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    mono: "ui-monospace, Menlo, Consolas, monospace",
};
export type Settings = {
    colors: Swatches;
    corners?: number;
    title?: number;
    spacing?: "compact" | "roomy";
    shadow?: "flat" | "lifted";
    button?: "solid" | "gradient";
    font?: string;
    logo?: string;
    wallpaper?: string;
};
const start = "/* vPanel design ";
const end = "/* End vPanel design */";
const colorMarker = "/* vPanel colors */\n";
const root = "html[data-appearance]";
const image =
    /^assets\/(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*\.(?:png|jpe?g|webp)$/i;
const font =
    /^assets\/(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*\.woff2$/i;

// Only recognized values can become CSS in the live canvas.
function valid(options: unknown): boolean {
    if (!options || typeof options !== "object" || Array.isArray(options))
        return false;
    return Object.entries(options).every(([key, v]) => {
        switch (key) {
            case "corners":
                return Number.isInteger(v) && v >= 0 && v <= 32;
            case "title":
                return Number.isInteger(v) && v >= 22 && v <= 54;
            case "spacing":
                return v === "compact" || v === "roomy";
            case "shadow":
                return v === "flat" || v === "lifted";
            case "button":
                return v === "solid" || v === "gradient";
            case "font":
                return (
                    typeof v === "string" &&
                    (Object.hasOwn(fonts, v) || font.test(v))
                );
            case "wallpaper":
                return (
                    typeof v === "string" &&
                    (v === "glow" || v === "flat" || image.test(v))
                );
            case "logo":
                return typeof v === "string" && image.test(v);
            default:
                return false;
        }
    });
}

function colorRules(colors: Swatches) {
    const rules = Object.entries(colors)
        .map(([name, value]) => "    --" + name + ": " + value + ";\n")
        .join("");
    return rules ? colorMarker + root + " {\n" + rules + "}\n" : "";
}
function readColors(text: string): Swatches {
    const colors: Swatches = {};
    for (const [, name, value] of text.matchAll(
        /    --([a-z-]+): (#[a-fA-F\d]{6});\n/g,
    )) {
        if (Object.hasOwn(labels, name)) colors[name as Color] = value;
    }
    return colors;
}

export function designCss(settings: Settings, asset = (path: string) => path) {
    const {
        colors,
        wallpaper,
        logo,
        button,
        shadow,
        corners,
        title,
        spacing,
        font,
    } = settings;
    const variables: string[] = [];
    const rules: string[] = [];
    function rule(selector: string, content: string) {
        rules.push(root + " " + selector + " {\n    " + content + "\n}\n");
    }
    if (colors.primary || colors["primary-hover"] || button) {
        const from =
            button === "solid"
                ? "var(--primary)"
                : button === "gradient"
                  ? "color-mix(in srgb, var(--accent) 25%, var(--primary-hover))"
                  : "var(--primary-hover)";
        variables.push(
            "--accent-fill: linear-gradient(175deg, " +
                from +
                ", var(--primary));",
        );
        rule(
            '[data-vp="switch"][data-state="checked"]',
            "background: var(--accent-fill);",
        );
    }
    if (colors.accent) variables.push("--icon-from: var(--accent);");
    if (colors.primary) variables.push("--icon-to: var(--primary);");
    if (colors.raised) variables.push("--dialog-fill: var(--raised);");
    if (colors.muted) variables.push("--subtle: var(--muted);");
    if (colors.surface)
        rule(
            '[data-vp="auth-window"]',
            "background-color: color-mix(in srgb, var(--surface) 88%, transparent);",
        );
    if (shadow)
        variables.push(
            "--card-shadow: " +
                (shadow === "flat"
                    ? "none"
                    : "inset 0 1px 0 #ffffff0d, 0 10px 24px #0003") +
                ";",
        );
    if (corners !== undefined) {
        variables.push(
            "--panel-radius: " + corners + "px;",
            "--dialog-radius: " + Math.round(corners * 1.25) + "px;",
            "--control-radius: " + Math.round(corners * 0.68) + "px;",
        );
        rule('[data-vp="auth-window"]', "border-radius: var(--dialog-radius);");
        rule(
            ':is([data-vp="page-actions"],.dialog-actions,.guest-tools,.admin-tools) [data-vp="button"][data-size="default"],\n' +
                root +
                ' [data-vp="auth-panel"] form button.primary',
            "border-radius: var(--control-radius);",
        );
    }
    if (title !== undefined) {
        variables.push("--title-size: " + title + "px;");
        rule(
            '[data-vp="page-header"] h1,\n' +
                root +
                ' [data-vp="auth-window"] [data-vp="auth-panel"] h1',
            "font-size: min(" + title + "px, 9vw);",
        );
    }
    if (spacing) {
        rule(
            '[data-vp="panel"] [data-vp="instance-list"] [data-vp="instance-card"],\n' +
                root +
                ' [data-vp="panel"] [data-vp="inventory-row"].resource-row',
            "padding-block: " + (spacing === "compact" ? 8 : 20) + "px;",
        );
    }
    if (font) {
        if (Object.hasOwn(fonts, font))
            variables.push(
                "font-family: " + fonts[font as keyof typeof fonts] + ";",
            );
        else if (asset(font)) {
            rules.push(
                '@font-face {\n    font-family: "vPanel Theme";\n    src: url("' +
                    asset(font) +
                    '") format("woff2");\n    font-display: swap;\n}\n',
            );
            variables.push(
                'font-family: "vPanel Theme", system-ui, sans-serif;',
            );
        }
    }
    if (logo && asset(logo))
        rule(
            '[data-vp="brand"] img,\n' + root + ' [data-vp="auth-logo"]',
            'content: url("' + asset(logo) + '");\n    object-fit: contain;',
        );
    if (wallpaper) {
        let background = "var(--canvas)";
        if (wallpaper === "glow") {
            background =
                "radial-gradient(ellipse at 82% -15%, color-mix(in srgb, var(--primary) 55%, transparent), transparent 62%), radial-gradient(ellipse at 5% 110%, color-mix(in srgb, var(--accent) 15%, transparent), transparent 55%), var(--canvas)";
        } else if (wallpaper !== "flat" && asset(wallpaper)) {
            background =
                'linear-gradient(#05060d88, #05060dbb), url("' +
                asset(wallpaper) +
                '") center / cover no-repeat, var(--canvas)';
        }
        rule(
            '[data-vp="panel"],\n' + root + ' [data-vp="auth"]::before',
            "background: " + background + ";",
        );
    }
    const base = variables.length
        ? root + " {\n    " + variables.join("\n    ") + "\n}\n"
        : "";
    return colorRules(colors) + base + rules.join("");
}

function managed(settings: Settings) {
    const { colors, ...options } = settings;
    return (
        start +
        JSON.stringify(options) +
        " */\n" +
        designCss(settings) +
        end +
        "\n"
    );
}

// Only replace our own exact output. Unknown rules and manual edits stay in the file.
export function readDesign(css: string) {
    const index = css.lastIndexOf(start);
    if (index >= 0) {
        const stop = css.indexOf(" */\n", index);
        const close = css.indexOf(end, index);
        if (stop > index && close > stop) {
            try {
                const options = JSON.parse(
                    css.slice(index + start.length, stop),
                );
                if (valid(options)) {
                    const settings: Settings = {
                        ...options,
                        colors: readColors(css.slice(stop, close)),
                    };
                    const generated = managed(settings);
                    if (css.startsWith(generated, index)) {
                        return {
                            settings,
                            before: css.slice(0, index),
                            after: css.slice(index + generated.length),
                        };
                    }
                }
            } catch {
                /* Preserve hand-edited CSS as-is. */
            }
        }
    }
    // A package saved by the original color editor has a single trailing block.
    const old = css.lastIndexOf(colorMarker);
    if (old >= 0) {
        const colors = readColors(css.slice(old));
        if (colorRules(colors).trimEnd() === css.slice(old).trimEnd()) {
            return {
                settings: { colors } as Settings,
                before: css.slice(0, old),
                after: "",
            };
        }
    }
    return { settings: { colors: {} } as Settings, before: css, after: "" };
}

export function changeDesign(css: string, patch: Partial<Settings>) {
    const { settings, before, after } = readDesign(css);
    const next = { ...settings, ...patch };
    const separator = before && !before.endsWith("\n") ? "\n" : "";
    if (!designCss(next))
        return (before + after).trim()
            ? before + after
            : "html[data-appearance] {}\n";
    return before + separator + managed(next) + after;
}
export function changeColor(css: string, name: Color, value?: string) {
    const colors = { ...readDesign(css).settings.colors };
    if (value) colors[name] = value;
    else delete colors[name];
    return changeDesign(css, { colors });
}
