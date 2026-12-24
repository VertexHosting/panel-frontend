import {
    PanelLeft,
    PanelTop,
    MousePointerClick,
    Sun,
    Moon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Design, Page } from "./visual";

const locations = [
    [
        "sidebar",
        PanelLeft,
        "Workspace sidebar",
        "Open from navigation and search.",
    ],
    [
        "action",
        MousePointerClick,
        "Instance action",
        "Add a shortcut beside the server actions.",
    ],
    [
        "card",
        PanelTop,
        "Overview card",
        "Show the content directly on an instance.",
    ],
] as const;

export function Placements({
    page,
    update,
}: {
    page: Page;
    update: (page: Page) => void;
}) {
    return (
        <>
            <Label>
                Page title
                <Input
                    maxLength={80}
                    placeholder="New page"
                    value={page.title}
                    onChange={(event) =>
                        update({ ...page, title: event.target.value })
                    }
                />
            </Label>
            <h3>Where should it appear?</h3>
            <div className="xb-places">
                {locations.map(([key, Icon, label, description]) => (
                    <Label key={key}>
                        <Icon size={16} />
                        <span>
                            {label}
                            <small>{description}</small>
                        </span>
                        <Switch
                            aria-label={label}
                            checked={page[key]}
                            onCheckedChange={(v) =>
                                update({ ...page, [key]: v })
                            }
                        />
                    </Label>
                ))}
            </div>
            <p>
                Leave all three off for a page opened by a button on another
                page.
            </p>
        </>
    );
}

const swatches = [
    ["Blue", "#527aff"],
    ["Purple", "#9562e8"],
    ["Rose", "#db5284"],
    ["Orange", "#da7628"],
    ["Teal", "#139b85"],
    ["Sky", "#138fd0"],
];
export function Style({
    design,
    update,
}: {
    design: Design;
    update: (design: Design) => void;
}) {
    return (
        <>
            <h3>Appearance</h3>
            <div className="xb-themes">
                {(["dark", "light"] as const).map((mode) => (
                    <button
                        type="button"
                        key={mode}
                        aria-pressed={design.appearance === mode}
                        onClick={() => update({ ...design, appearance: mode })}
                    >
                        {mode === "dark" ? (
                            <>
                                <Moon size={16} />
                                Dark
                            </>
                        ) : (
                            <>
                                <Sun size={16} />
                                Light
                            </>
                        )}
                    </button>
                ))}
            </div>
            <h3>Accent color</h3>
            <div className="xb-swatches">
                {swatches.map(([name, color]) => (
                    <button
                        key={name}
                        type="button"
                        aria-label={name}
                        title={name}
                        style={{ backgroundColor: color }}
                        aria-pressed={design.accent === color}
                        onClick={() => update({ ...design, accent: color })}
                    />
                ))}
            </div>
            <Label className="xb-color">
                Custom color
                <code>{design.accent}</code>
                <input
                    aria-label="Choose custom color"
                    type="color"
                    value={design.accent}
                    onChange={(e) =>
                        update({ ...design, accent: e.target.value })
                    }
                />
            </Label>
            <p>
                These settings apply to every page and card in this extension.
            </p>
        </>
    );
}
