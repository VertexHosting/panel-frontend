import type { Appearance } from "@/features/config/panel-config";

export const labels = {
    accent: "Accent",
    primary: "Buttons",
    "primary-hover": "Button hover",
    focus: "Focus ring",
    canvas: "Background",
    surface: "Cards",
    raised: "Raised surfaces",
    deep: "Inset areas",
    ink: "Text",
    muted: "Secondary text",
} as const;
export type Color = keyof typeof labels;
export type Swatches = Partial<Record<Color, string>>;

// Starting values for the swatches only. Unset variables inherit the real layout CSS.
const desktop = {
    accent: "#94a5ff",
    primary: "#1c2c90",
    "primary-hover": "#283cb6",
    focus: "#9aabff",
    canvas: "#17171a",
    surface: "#222225",
    raised: "#2e2e33",
    deep: "#111113",
    ink: "#f5f5f7",
    muted: "#b2b2ba",
};
export const defaults: Record<Appearance, typeof desktop> = {
    desktop,
    cloud: {
        ...desktop,
        canvas: "#14161c",
        surface: "#2a2d37",
        raised: "#343741",
        deep: "#101116",
        ink: "#f5f6fa",
        muted: "#b4bac8",
        accent: "#acbfff",
        focus: "#afc8ff",
    },
    studio: {
        ...desktop,
        canvas: "#000000",
        deep: "#09090b",
        surface: "#151517",
        raised: "#202023",
        muted: "#aaaab1",
        accent: "#98b3ff",
    },
};
export const palettes = [
    {
        name: "Iris",
        colors: {
            canvas: "#16151f",
            surface: "#222030",
            raised: "#312e44",
            deep: "#110f19",
            primary: "#5741b8",
            "primary-hover": "#7157d8",
            accent: "#c3b4ff",
            focus: "#b798ff",
            ink: "#f7f5ff",
            muted: "#b6b1c9",
        },
    },
    {
        name: "Cobalt",
        colors: {
            canvas: "#101727",
            surface: "#1b253b",
            raised: "#263451",
            deep: "#0b101e",
            primary: "#204bbd",
            "primary-hover": "#3066da",
            accent: "#8eb9ff",
            focus: "#95aeff",
            ink: "#f2f7ff",
            muted: "#a2b3d2",
        },
    },
    {
        name: "Tide",
        colors: {
            canvas: "#0c191a",
            surface: "#162b2b",
            raised: "#1e3939",
            deep: "#081112",
            primary: "#00655d",
            "primary-hover": "#007c72",
            accent: "#7be6d4",
            focus: "#8fe2d7",
            ink: "#edfffa",
            muted: "#a0bcb9",
        },
    },
    {
        name: "Rose",
        colors: {
            canvas: "#21151c",
            surface: "#32202b",
            raised: "#452c3c",
            deep: "#190e15",
            primary: "#a1285d",
            "primary-hover": "#bf3b76",
            accent: "#ffa8cb",
            focus: "#ffa1d6",
            ink: "#fff2f8",
            muted: "#c6a9b9",
        },
    },
    {
        name: "Ember",
        colors: {
            canvas: "#1e1612",
            surface: "#30241d",
            raised: "#413025",
            deep: "#17100c",
            primary: "#a1431c",
            "primary-hover": "#b65525",
            accent: "#ffbb82",
            focus: "#ffb478",
            ink: "#fff5e9",
            muted: "#ceb7a6",
        },
    },
    {
        name: "Graphite",
        colors: {
            canvas: "#111113",
            surface: "#1d1d20",
            raised: "#2a2a2e",
            deep: "#09090b",
            primary: "#47474f",
            "primary-hover": "#60606a",
            accent: "#e2e2e9",
            focus: "#bbbcc2",
            ink: "#f7f7f8",
            muted: "#acacb3",
        },
    },
];
export function contrast(a: string, b: string) {
    function luminance(hex: string) {
        const [r, g, b] = [1, 3, 5].map((i) => {
            const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    const l = luminance(a),
        r = luminance(b);
    return (Math.max(l, r) + 0.05) / (Math.min(l, r) + 0.05);
}
