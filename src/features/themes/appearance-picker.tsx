"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { flushSync } from "react-dom";
import { Check, Palette, X } from "lucide-react";
import { useSession } from "@/features/auth/session";
import { Button } from "@/components/ui/button";
import {
    appearances,
    usePanelConfig,
    type Appearance,
} from "@/features/config/panel-config";

const choices = Object.keys(appearances) as Appearance[];

function usePreview() {
    const { data, preview, setPreview } = usePanelConfig();
    const { user } = useSession();
    // A personal override can hide even the panel’s current layout.
    const current =
        user?.appearance || user?.theme_id || data?.theme_id
            ? null
            : (data?.appearance ?? "desktop");

    function change(next: Appearance | null) {
        const update = () =>
            setPreview(next && next !== current ? { appearance: next } : null);
        if (
            !document.startViewTransition ||
            document.documentElement.dataset.reduceMotion === "true" ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            update();
            return;
        }
        document.startViewTransition(() => flushSync(update));
    }
    return { current, preview, change };
}

export function AppearanceChoice({
    name,
    value,
    label,
    description,
    layout,
    disabled,
    checked,
    onChange,
    children,
}: {
    name: string;
    value: string;
    label: string;
    description?: string;
    layout?: Appearance;
    disabled?: boolean;
    checked: boolean;
    onChange: () => void;
    children?: ReactNode;
}) {
    return (
        <label className="look-choice" data-look={layout}>
            <input
                type="radio"
                aria-label={label}
                name={name}
                value={value}
                disabled={disabled}
                checked={checked}
                onChange={onChange}
            />
            <span className="look-sample" aria-hidden="true">
                {children ?? (
                    <>
                        <span className="look-tile" />
                        <span className="look-tile" />
                        <span className="look-tile" />
                        <span className="look-tile" />
                        {layout !== "studio" && (
                            <span className="look-sample-nav">
                                <span />
                                <span />
                                <span />
                            </span>
                        )}
                    </>
                )}
            </span>
            <span className="look-name">
                {label}
                {checked && <Check size={15} strokeWidth={3} />}
            </span>
            {description && <small>{description}</small>}
        </label>
    );
}

export function LayoutChoices({
    name,
    value,
    onChange,
    compact = false,
}: {
    name: string;
    value: Appearance | null;
    onChange: (choice: Appearance) => void;
    compact?: boolean;
}) {
    return choices.map((layout) => (
        <AppearanceChoice
            key={layout}
            name={name}
            value={layout}
            label={appearances[layout].name}
            description={compact ? undefined : appearances[layout].description}
            layout={layout}
            checked={value === layout}
            onChange={() => onChange(layout)}
        />
    ));
}

export function PresetAppearance({ initial }: { initial: Appearance }) {
    const [value, setValue] = useState(initial);
    return (
        <div className="preset-look">
            <span>Appearance</span>
            <div
                className="look-choices"
                role="radiogroup"
                aria-label="Appearance"
            >
                <LayoutChoices
                    name="appearance"
                    compact
                    value={value}
                    onChange={setValue}
                />
            </div>
        </div>
    );
}

export function AppearancePreview({ edit }: { edit?: () => void }) {
    const { current, preview, change } = usePreview();
    return (
        <section className="surface-panel look-panel">
            <div className="admin-line">
                <div>
                    <h2>Appearance</h2>
                    <p className="muted">
                        Preview a layout in this tab. The active preset sets the
                        panel default.
                    </p>
                </div>
                {edit && preview && (
                    <Button className="secondary" onClick={edit}>
                        Use in active preset
                    </Button>
                )}
            </div>
            <div
                className="look-choices"
                role="radiogroup"
                aria-label="Appearance"
            >
                <LayoutChoices
                    name="preview"
                    value={
                        preview?.theme || preview?.draft
                            ? null
                            : (preview?.appearance ?? current)
                    }
                    onChange={change}
                />
            </div>
        </section>
    );
}

export function PreviewBar() {
    const { preview, change } = usePreview();
    const path = usePathname();
    if (!preview) return null;
    return (
        <aside className="look-bar" aria-label="Appearance preview">
            <Palette size={16} />
            <span>Preview</span>
            {preview.theme || preview.draft ? (
                <strong>{preview.theme?.name ?? preview.draft?.name}</strong>
            ) : (
                <select
                    aria-label="Preview appearance"
                    value={preview.appearance}
                    onChange={(e) => change(e.target.value as Appearance)}
                >
                    {choices.map((key) => (
                        <option key={key} value={key}>
                            {appearances[key].name}
                        </option>
                    ))}
                </select>
            )}
            {!preview.draft && path !== "/admin/config" && (
                <Link href="/admin/config">Panel config</Link>
            )}
            <Button
                size="icon"
                variant="ghost"
                aria-label="Exit preview"
                title="Exit preview"
                onClick={() => change(null)}
            >
                <X />
            </Button>
        </aside>
    );
}
