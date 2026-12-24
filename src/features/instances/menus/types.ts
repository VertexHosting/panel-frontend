export const kinds = {
    bool: "Switch",
    select: "Dropdown",
    input_str: "Text input",
    input_int: "Number input",
    slider: "Slider",
    button: "Button",
    readonly: "Read-only text",
    badge: "Badge",
    progress: "Progress",
    label: "Label",
    separator: "Separator",
};

export type Kind = keyof typeof kinds;
export const scripted = (type: Kind) =>
    type !== "label" && type !== "separator";
export const writable = (type: Kind) =>
    ["input_int", "input_str", "bool", "select", "slider"].includes(type);
export type Menu = {
    id: string;
    name: string;
    description: string | null;
    position: number;
};

export type Item = {
    id: string;
    name: string | null;
    description: string | null;
    type: Kind;
    position: number;
    updated_at: string;
    accent_color: string | null;
    options: { min?: number; max?: number; step?: number; choices?: string[] };
    confirm: boolean;
    confirmation_msg: string | null;
    destructive: boolean;
    timeout_seconds: number;
};

export type Setting = string | number | boolean;
export type Reading = {
    id: string;
    value: Setting | null;
    error: string | null;
};
