import { useState, type CSSProperties } from "react";
import {
    Check,
    Cloud,
    Monitor,
    RotateCcw,
    LayoutTemplate,
    TriangleAlert,
} from "lucide-react";
import { appearances, type Appearance } from "@/features/config/panel-config";
import {
    labels,
    palettes,
    defaults,
    contrast,
    type Swatches,
    type Color,
} from "./palette";
import type { Settings } from "./design";

type Props = {
    layout: Appearance;
    settings: Settings;
    update: (changes: Partial<Settings>) => void;
};

export function LayoutChoice({
    layout,
    set,
}: {
    layout: Appearance;
    set: (value: Appearance) => void;
}) {
    const choices = { desktop: Monitor, cloud: Cloud, studio: LayoutTemplate };
    return (
        <div data-control="layout" className="tb-control">
            <h3>Layout</h3>
            <div className="tb-layouts" role="group" aria-label="Layout">
                {(Object.keys(choices) as Appearance[]).map((name) => {
                    const Icon = choices[name];
                    return (
                        <button
                            type="button"
                            key={name}
                            title={appearances[name].description}
                            aria-pressed={name === layout}
                            onClick={() => set(name)}
                        >
                            <Icon size={18} />
                            {appearances[name].name}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function HexColor({
    name,
    value,
    set,
}: {
    name: string;
    value: string;
    set: (hex: string) => void;
}) {
    const [typing, display] = useState<string>();
    const valid = typing === undefined || /^#?[\da-f]{6}$/i.test(typing);
    return (
        <input
            className="tb-hex"
            type="text"
            spellCheck={false}
            autoComplete="off"
            aria-label={name + " hex"}
            aria-invalid={!valid}
            maxLength={7}
            value={typing ?? value.toUpperCase()}
            onChange={(event) => {
                const text = event.target.value.trim();
                display(text);
                if (/^#?[\da-f]{6}$/i.test(text))
                    set("#" + text.replace("#", "").toLowerCase());
            }}
            onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === "Escape")
                    event.currentTarget.blur();
            }}
            onBlur={() => display(undefined)}
            onFocus={(event) => event.target.select()}
        />
    );
}

function Reset({
    name,
    clear,
    active,
}: {
    name: string;
    clear: () => void;
    active: boolean;
}) {
    return (
        <button
            type="button"
            className="tb-reset"
            disabled={!active}
            title={"Reset " + name}
            aria-label={"Reset " + name}
            onClick={clear}
        >
            <RotateCcw size={13} />
        </button>
    );
}

function ColorControl({
    name,
    layout,
    colors,
    set,
}: {
    name: Color;
    layout: Appearance;
    colors: Swatches;
    set: (value?: string) => void;
}) {
    const color = colors[name] ?? defaults[layout][name];
    const label = labels[name];
    return (
        <div className="tb-color" data-control={name}>
            <label>
                <input
                    type="color"
                    aria-label={label}
                    value={color}
                    onChange={(event) => set(event.target.value)}
                />
                <span>{label}</span>
            </label>
            <HexColor name={label} value={color} set={set} />
            <Reset name={label} active={!!colors[name]} clear={() => set()} />
        </div>
    );
}

export function ColorControls({ layout, settings, update }: Props) {
    const { colors } = settings;
    const active = { ...defaults[layout], ...colors };
    const issues = [
        contrast(active.ink, active.canvas) < 4.5 ||
        contrast(active.ink, active.surface) < 4.5
            ? "Text"
            : null,
        contrast(active.muted, active.surface) < 4.5 ? "Secondary text" : null,
        contrast("#ffffff", active.primary) < 4.5 ||
        contrast("#ffffff", active["primary-hover"]) < 4.5
            ? "Buttons"
            : null,
    ].filter(Boolean);
    function change(name: Color, hex?: string) {
        const next = { ...colors };
        if (hex) next[name] = hex;
        else delete next[name];
        update({ colors: next });
    }
    return (
        <>
            <div className="tb-control">
                <div className="tb-row">
                    <h3>Color palette</h3>
                    <button
                        type="button"
                        className="tb-link"
                        disabled={!Object.keys(colors).length}
                        onClick={() => update({ colors: {} })}
                    >
                        Reset colors
                    </button>
                </div>
                <div className="tb-palettes">
                    {palettes.map((preset) => {
                        const { name, colors: values } = preset;
                        const selected = (Object.keys(values) as Color[]).every(
                            (key) => active[key].toLowerCase() === values[key],
                        );
                        return (
                            <button
                                type="button"
                                key={name}
                                aria-pressed={selected}
                                onClick={() => update({ colors: values })}
                                style={
                                    {
                                        "--swatch": values.accent,
                                        "--main": values.primary,
                                        "--base": values.canvas,
                                        "--layer": values.raised,
                                    } as CSSProperties
                                }
                            >
                                <span className="tb-art" aria-hidden>
                                    {selected && (
                                        <Check size={14} strokeWidth={3} />
                                    )}
                                </span>
                                {name}
                            </button>
                        );
                    })}
                </div>
            </div>
            <div className="tb-control">
                <h3>Fine-tune</h3>
                {issues.length > 0 && (
                    <div className="tb-warn">
                        <TriangleAlert size={16} />{" "}
                        <span>
                            Low contrast for {issues.join(", ").toLowerCase()}.
                            Try a lighter text color or a darker background.
                        </span>
                    </div>
                )}
                <div className="tb-color-list">
                    {(Object.keys(labels) as Color[]).map((key) => (
                        <ColorControl
                            name={key}
                            key={key}
                            layout={layout}
                            colors={colors}
                            set={(hex) => change(key, hex)}
                        />
                    ))}
                </div>
            </div>
        </>
    );
}

function Slider({
    label,
    name,
    min,
    max,
    value,
    base,
    set,
}: {
    label: string;
    name: string;
    min: number;
    max: number;
    value?: number;
    base: number;
    set: (value?: number) => void;
}) {
    return (
        <div data-control={name} className="tb-control">
            <div className="tb-row">
                <h3>{label}</h3>
                <output>
                    {value === undefined ? "Default" : value + " px"}
                </output>
                <Reset
                    name={label}
                    active={value !== undefined}
                    clear={() => set()}
                />
            </div>
            <input
                aria-label={label}
                type="range"
                min={min}
                max={max}
                value={value ?? base}
                onChange={(e) => set(e.target.valueAsNumber)}
            />
        </div>
    );
}

function StyleChoice<T extends string>({
    name,
    label,
    options,
    selected,
    set,
}: {
    name: string;
    label: string;
    options: readonly (readonly [T | undefined, string])[];
    selected: T | undefined;
    set: (value?: T) => void;
}) {
    return (
        <div className="tb-control" data-control={name}>
            <h3>{label}</h3>
            <div className="tb-switch" role="group" aria-label={label}>
                {options.map(([value, caption]) => (
                    <button
                        type="button"
                        key={caption}
                        aria-pressed={selected === value}
                        onClick={() => set(value)}
                    >
                        {caption}
                    </button>
                ))}
            </div>
        </div>
    );
}

export function StyleControls({ layout, settings, update }: Props) {
    return (
        <>
            <Slider
                label="Corner radius"
                name="corners"
                min={0}
                max={32}
                base={{ desktop: 14, studio: 20, cloud: 21 }[layout]}
                value={settings.corners}
                set={(corners) => update({ corners })}
            />
            <Slider
                label="Heading size"
                name="title"
                min={22}
                max={54}
                base={{ desktop: 29, studio: 52, cloud: 32 }[layout]}
                value={settings.title}
                set={(title) => update({ title })}
            />
            <StyleChoice
                name="spacing"
                label="List spacing"
                selected={settings.spacing}
                set={(spacing) => update({ spacing })}
                options={[
                    ["compact", "Compact"],
                    [undefined, "Default"],
                    ["roomy", "Roomy"],
                ]}
            />
            <StyleChoice
                name="shadow"
                label="Shadows"
                selected={settings.shadow}
                set={(shadow) => update({ shadow })}
                options={[
                    [undefined, "Default"],
                    ["flat", "None"],
                    ["lifted", "Soft"],
                ]}
            />
            <StyleChoice
                name="button"
                label="Button fill"
                selected={settings.button}
                set={(button) => update({ button })}
                options={[
                    [undefined, "Default"],
                    ["solid", "Solid"],
                    ["gradient", "Gradient"],
                ]}
            />
        </>
    );
}
