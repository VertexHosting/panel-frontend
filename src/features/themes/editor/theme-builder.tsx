import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { ArrowLeft, ArrowRight, Pencil, Redo2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/package-editor/fields";
import { readManifest, writeManifest, type Draft } from "./package";
import { readDesign, changeDesign, type Settings } from "./design";
import { labels } from "./palette";
import { ThemePreview } from "./preview";
import { type Screen } from "./sample-screens";
import { ColorControls, StyleControls, LayoutChoice } from "./controls";
import { AssetControl } from "./branding";

const tabs = ["Colors", "Style", "Branding"] as const;
type Tab = (typeof tabs)[number];
type Props = {
    draft: Draft;
    edit: (patch: Partial<Draft>) => void;
    model: ReturnType<typeof readManifest>;
    panelName: string;
    busy: boolean;
    children: ReactNode;
};

function suggestedFilename(name: string) {
    const base = name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 100)
        .replace(/^-|-$/g, "");
    return (base || "my-theme") + ".vpt";
}

export function ThemeBuilder({
    draft,
    model,
    panelName,
    busy,
    edit,
    children,
}: Props) {
    const [review, setReview] = useState(false);
    const [tab, setTab] = useState<Tab>("Colors");
    const [screen, setScreen] = useState<Screen>("Instances");
    const [past, setPast] = useState<Draft[]>([]);
    const [future, setFuture] = useState<Draft[]>([]);
    const lastInput = useRef<Element | null>(null);
    const inspector = useRef<HTMLDivElement>(null);
    const highlight = useRef<number>(0);
    const { settings, before, after } = useMemo(
        () => readDesign(draft.css),
        [draft.css],
    );
    const custom = (before + after).trim();
    const layout = model.extends;
    useLayoutEffect(() => {
        if (inspector.current) inspector.current.scrollTop = 0;
    }, [tab, review]);

    function apply(patch: Partial<Draft>) {
        if (
            busy ||
            Object.entries(patch).every(
                ([key, v]) => v === draft[key as keyof Draft],
            )
        )
            return;
        const field = document.activeElement;
        if (!lastInput.current || field !== lastInput.current)
            setPast((history) => [...history.slice(-29), draft]);
        lastInput.current = field instanceof HTMLInputElement ? field : null;
        setFuture([]);
        edit(patch);
    }
    function details(values: Partial<typeof model>) {
        const auto =
            values.name !== undefined &&
            draft.filename === suggestedFilename(model.name);
        apply({
            manifest: writeManifest({ ...model, ...values }),
            ...(auto ? { filename: suggestedFilename(values.name!) } : {}),
        });
    }
    function update(settings: Partial<Settings>) {
        apply({ css: changeDesign(draft.css, settings) });
    }
    function restore(redo: boolean) {
        const stack = redo ? future : past;
        const previous = stack.at(-1);
        if (!previous || busy) return;
        if (redo) {
            setPast([...past, draft]);
            setFuture(future.slice(0, -1));
        } else {
            setFuture([...future, draft]);
            setPast(past.slice(0, -1));
        }
        lastInput.current = null;
        edit(previous);
    }
    useEffect(() => {
        function shortcut(e: KeyboardEvent) {
            if (
                !(e.metaKey || e.ctrlKey) ||
                e.key.toLowerCase() !== "z" ||
                e.altKey ||
                e.defaultPrevented ||
                document.querySelector('[role="dialog"], [role="alertdialog"]')
            )
                return;
            if (
                e.target instanceof HTMLInputElement &&
                e.target.type === "text"
            )
                return;
            e.preventDefault();
            restore(e.shiftKey);
        }
        window.addEventListener("keydown", shortcut);
        return () => window.removeEventListener("keydown", shortcut);
    });
    const inspect = useCallback((key: string) => {
        const section =
            key === "logo" || key === "wallpaper"
                ? "Branding"
                : Object.hasOwn(labels, key) || key === "layout"
                  ? "Colors"
                  : "Style";
        setTab(section);
        requestAnimationFrame(() => {
            const field = inspector.current?.querySelector<HTMLElement>(
                '[data-control="' + key + '"]',
            );
            if (!field) return;
            field.scrollIntoView({ block: "nearest" });
            inspector.current
                ?.querySelectorAll("[data-highlight]")
                .forEach((s) => s.removeAttribute("data-highlight"));
            field.dataset.highlight = "";
            window.clearTimeout(highlight.current);
            highlight.current = window.setTimeout(
                () => field.removeAttribute("data-highlight"),
                1500,
            );
        });
    }, []);
    useEffect(() => () => window.clearTimeout(highlight.current), []);
    const controls = { layout, settings, update };
    const assets = { draft, settings, edit: apply };
    const name = (
        <Input
            aria-label="Theme name"
            autoComplete="off"
            maxLength={64}
            placeholder="Theme name"
            value={model.name}
            onChange={(event) => details({ name: event.target.value })}
        />
    );
    return (
        <fieldset className="tb" disabled={busy}>
            <legend className="sr-only">Visual theme builder</legend>
            <div className="tb-bar">
                {review ? (
                    <Button
                        className="secondary"
                        onClick={() => setReview(false)}
                    >
                        <ArrowLeft /> Edit design
                    </Button>
                ) : (
                    <label className="tb-name">
                        {name}
                        <Pencil size={14} />
                    </label>
                )}
                <div className="tb-actions">
                    <Button
                        aria-label="Undo"
                        title="Undo"
                        size="icon"
                        variant="ghost"
                        disabled={!past.length}
                        onClick={() => restore(false)}
                    >
                        <Undo2 />
                    </Button>
                    <Button
                        aria-label="Redo"
                        title="Redo"
                        size="icon"
                        variant="ghost"
                        disabled={!future.length}
                        onClick={() => restore(true)}
                    >
                        <Redo2 />
                    </Button>
                    {review ? (
                        <div className="pe-actions">{children}</div>
                    ) : (
                        <Button onClick={() => setReview(true)}>
                            Review <ArrowRight />
                        </Button>
                    )}
                </div>
            </div>
            <div className="tb-work">
                <div
                    className="tb-inspector"
                    ref={inspector}
                    onBlurCapture={() => {
                        lastInput.current = null;
                    }}
                >
                    {review ? (
                        <div className="tb-section tb-details">
                            <h2>Review theme</h2>
                            <label>Theme name{name}</label>
                            <Text
                                label="Author"
                                value={model.author}
                                set={(author) => details({ author })}
                            />
                            <Text
                                label="Version"
                                value={model.version}
                                set={(version) => details({ version })}
                            />
                            <Text
                                label="Filename"
                                value={draft.filename}
                                set={(filename) => apply({ filename })}
                            />
                            <AssetControl target="thumbnail" {...assets} />
                            <p className="tb-note">
                                Save to your library, then use the theme in a
                                panel preset or show it in Preferences.
                            </p>
                            <p className="tb-note">
                                Only preview packages from authors you trust.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div
                                className="tb-switch tb-tabs"
                                role="group"
                                aria-label="Design tools"
                            >
                                {tabs.map((key) => (
                                    <button
                                        type="button"
                                        key={key}
                                        aria-pressed={tab === key}
                                        onClick={() => setTab(key)}
                                    >
                                        {key}
                                    </button>
                                ))}
                            </div>
                            <div className="tb-section">
                                {tab === "Colors" && (
                                    <>
                                        <LayoutChoice
                                            layout={layout}
                                            set={(value) =>
                                                details({ extends: value })
                                            }
                                        />
                                        <ColorControls {...controls} />
                                    </>
                                )}
                                {tab === "Style" && (
                                    <>
                                        <AssetControl
                                            target="font"
                                            {...assets}
                                        />
                                        <StyleControls {...controls} />
                                    </>
                                )}
                                {tab === "Branding" && (
                                    <>
                                        <AssetControl
                                            target="logo"
                                            {...assets}
                                        />
                                        <AssetControl
                                            target="wallpaper"
                                            {...assets}
                                        />
                                        <p className="tb-note">
                                            Your logo and background appear in
                                            the panel and on the sign-in screen.
                                            Uploaded files travel with the
                                            theme.
                                        </p>
                                    </>
                                )}
                            </div>
                        </>
                    )}
                </div>
                <ThemePreview
                    {...controls}
                    panelName={panelName}
                    screen={screen}
                    setScreen={setScreen}
                    files={draft.files}
                    inspect={review || busy ? undefined : inspect}
                    custom={!!custom && custom !== "html[data-appearance] {}"}
                />
            </div>
        </fieldset>
    );
}
