"use client";
import { useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Palette, X } from "lucide-react";
import {
    appearances,
    usePanelConfig,
    type Appearance,
} from "@/lib/panel-config";
import { Button } from "./ui/button";

const choices = Object.keys(appearances) as Appearance[];

function usePreview() {
    const { data, preview, setPreview } = usePanelConfig();
    const current = data?.appearance ?? "desktop";

    function change(next: Appearance | null) {
        const update = () =>
            setPreview(
                next && (next !== current || data?.theme_id)
                    ? { appearance: next }
                    : null,
            );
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

function AppearanceChoices({
    value,
    onChange,
    compact = false,
}: {
    value: Appearance | null;
    onChange: (choice: Appearance) => void;
    compact?: boolean;
}) {
    return (
        <div className="look-choices" role="radiogroup" aria-label="Appearance">
            {choices.map((key) => (
                <label key={key} className="look-choice" data-look={key}>
                    <input
                        type="radio"
                        aria-label={appearances[key].name}
                        name={compact ? "appearance" : "preview"}
                        value={key}
                        checked={value === key}
                        onChange={() => onChange(key)}
                    />
                    <span className="look-sample" aria-hidden="true">
                        <span className="look-tile" />
                        <span className="look-tile" />
                        <span className="look-tile" />
                        <span className="look-tile" />
                        {key !== "studio" && (
                            <span className="look-sample-nav">
                                <span />
                                <span />
                                <span />
                            </span>
                        )}
                    </span>
                    <span className="look-name">
                        {appearances[key].name}
                        {value === key && <Check size={15} strokeWidth={3} />}
                    </span>
                    {!compact && <small>{appearances[key].description}</small>}
                </label>
            ))}
        </div>
    );
}

export function PresetAppearance({ initial }: { initial: Appearance }) {
    const [value, setValue] = useState(initial);
    return (
        <div className="preset-look">
            <span>Appearance</span>
            <AppearanceChoices compact value={value} onChange={setValue} />
        </div>
    );
}

export function AppearancePreview({ edit }: { edit?: () => void }) {
    const { current, preview, change } = usePreview();
    const { data } = usePanelConfig();
    return (
        <section className="surface-panel look-panel">
            <div className="admin-line">
                <div>
                    <h2>Appearance</h2>
                    <p className="muted">
                        Preview a layout in this tab. The active preset sets the
                        look for everyone.
                    </p>
                </div>
                {edit && preview && (
                    <Button className="secondary" onClick={edit}>
                        Use in active preset
                    </Button>
                )}
            </div>
            <AppearanceChoices
                value={
                    preview?.theme || (!preview && data?.theme_id)
                        ? null
                        : (preview?.appearance ?? current)
                }
                onChange={change}
            />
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
