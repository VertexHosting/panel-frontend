import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MousePointer2, Monitor, Smartphone, Columns2 } from "lucide-react";
import type { Appearance } from "@/features/config/panel-config";
import type { Entry } from "@/components/package-editor/entry";
import { designCss, type Settings } from "./design";
import { SampleScreen, type Screen } from "./sample-screens";

const baseDocument = `<!doctype html><html lang="en" class="dark" data-reduce-motion="true"><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; form-action 'none'">
</head><body></body></html>`;
const screens: Screen[] = ["Instances", "Settings", "Sign in"];

type Props = {
    layout: Appearance;
    panelName: string;
    settings: Settings;
    files: Entry[];
    custom: boolean;
    inspect?: (field: string) => void;
    screen: Screen;
    setScreen: (screen: Screen) => void;
};

// The isolated document gets vPanel's own styles and validated visual controls.
// Raw theme.css only runs through the separate, explicit package preview.
function PreviewFrame({
    layout,
    panelName,
    settings,
    files,
    screen,
    inspect,
    phone,
    original,
}: Props & { phone: boolean; original: boolean }) {
    const wrapper = useRef<HTMLDivElement>(null);
    const [frame, setFrame] = useState<Document>();
    const [available, setAvailable] = useState({ width: 0, height: 0 });
    useLayoutEffect(() => {
        const observer = new ResizeObserver(([entry]) =>
            setAvailable(entry.contentRect),
        );
        observer.observe(wrapper.current!);
        return () => observer.disconnect();
    }, []);
    useLayoutEffect(() => {
        if (!frame) return;
        const links = Array.from(
            document.querySelectorAll<HTMLLinkElement>(
                'link[rel="stylesheet"]',
            ),
        )
            .filter(
                (link) =>
                    link.id !== "vpanel-theme" &&
                    new URL(link.href).origin === location.origin &&
                    new URL(link.href).pathname.includes("/_next/static/"),
            )
            .map((link) => {
                const copy = frame.createElement("link");
                copy.rel = "stylesheet";
                copy.href = link.href;
                return copy;
            });
        frame.head.append(...links);
        return () => links.forEach((link) => link.remove());
    }, [frame]);
    useLayoutEffect(() => {
        if (!frame) return;
        frame.documentElement.dataset.appearance = layout;
        frame.defaultView?.scrollTo(0, 0);
    }, [frame, layout, screen]);
    const assets = useRef(new Map<string, string>());
    useLayoutEffect(() => {
        const values = assets.current;
        for (const entry of files) {
            if (
                entry.path === settings.logo ||
                entry.path === settings.wallpaper ||
                entry.path === settings.font
            ) {
                values.set(entry.path, URL.createObjectURL(entry.data));
            }
        }
        return () => {
            for (const url of values.values()) URL.revokeObjectURL(url);
            values.clear();
        };
    }, [files, settings.wallpaper, settings.logo, settings.font]);
    useLayoutEffect(() => {
        if (!frame) return;
        const style = frame.createElement("style");
        const design = original
            ? ""
            : designCss(settings, (path) => assets.current.get(path) ?? "");
        style.textContent =
            design +
            "\n* { animation: none !important; scrollbar-width: thin; }\n" +
            (inspect && !original
                ? "[data-edit], [data-edit] * { cursor: pointer !important; } [data-edit]:hover:not(:has([data-edit]:hover)) { outline: 2px solid var(--accent); outline-offset: -2px; }"
                : "");
        frame.head.append(style);
        return () => style.remove();
    }, [frame, settings, original, files, inspect]);
    const width = phone ? 390 : 1100;
    const scale = Math.min(
        1,
        available.width / width,
        phone ? Math.max(0.74, available.height / 790) : 1,
    );
    const height = scale
        ? Math.min(phone ? 790 : 735, Math.floor(available.height / scale))
        : 0;
    return (
        <div className="tb-viewport" ref={wrapper} data-phone={phone}>
            <div
                className="tb-sheet"
                style={{ width: width * scale, height: height * scale }}
            >
                <iframe
                    title="Sample panel"
                    srcDoc={baseDocument}
                    tabIndex={-1}
                    onLoad={(event) =>
                        setFrame(
                            event.currentTarget.contentDocument ?? undefined,
                        )
                    }
                    style={{ width, height, transform: "scale(" + scale + ")" }}
                />
                {frame &&
                    createPortal(
                        <div
                            onClickCapture={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                const field = (
                                    event.target as Element
                                ).closest<HTMLElement>("[data-edit]")?.dataset
                                    .edit;
                                if (field && !original) inspect?.(field);
                            }}
                        >
                            <SampleScreen
                                layout={layout}
                                screen={screen}
                                panelName={panelName}
                            />
                        </div>,
                        frame.body,
                    )}
            </div>
        </div>
    );
}

export function ThemePreview(props: Props) {
    const [choice, setPhone] = useState<boolean>();
    const [narrow, setNarrow] = useState(false);
    useLayoutEffect(() => {
        const media = window.matchMedia("(max-width: 760px)");
        const change = () => setNarrow(media.matches);
        change();
        media.addEventListener("change", change);
        return () => media.removeEventListener("change", change);
    }, []);
    const phone = choice ?? narrow;
    const [comparison, compare] = useState<{
        settings: Settings;
        layout: Appearance;
    }>();
    const original =
        comparison?.settings === props.settings &&
        comparison.layout === props.layout;
    const { screen, setScreen, inspect, custom } = props;
    return (
        <section className="tb-preview" aria-label="Live preview">
            <div className="tb-preview-bar">
                <div
                    className="tb-switch"
                    role="group"
                    aria-label="Sample screen"
                >
                    {screens.map((key) => (
                        <button
                            type="button"
                            key={key}
                            aria-pressed={key === screen}
                            onClick={() => setScreen(key)}
                        >
                            {key}
                        </button>
                    ))}
                </div>
                <div className="tb-view-tools">
                    <button
                        type="button"
                        aria-label="Desktop preview"
                        aria-pressed={!phone}
                        title="Desktop"
                        onClick={() => setPhone(false)}
                    >
                        <Monitor size={16} />
                    </button>
                    <button
                        type="button"
                        aria-label="Phone preview"
                        aria-pressed={phone}
                        title="Phone"
                        onClick={() => setPhone(true)}
                    >
                        <Smartphone size={16} />
                    </button>
                </div>
            </div>
            <div className="tb-stage">
                <PreviewFrame {...props} phone={phone} original={original} />
            </div>
            <div className="tb-preview-bottom">
                <span>
                    {original ? (
                        "Showing the original layout."
                    ) : inspect ? (
                        <>
                            <MousePointer2 size={14} /> Select an element to
                            edit its style.
                        </>
                    ) : (
                        "Sample data only"
                    )}
                </span>
                <button
                    type="button"
                    aria-pressed={original}
                    onClick={() =>
                        compare(
                            original
                                ? undefined
                                : {
                                      settings: props.settings,
                                      layout: props.layout,
                                  },
                        )
                    }
                >
                    <Columns2 size={14} />
                    {original ? "Show mine" : "Compare"}
                </button>
            </div>
            {custom && (
                <small className="tb-notice">
                    Your custom CSS is preserved. Use{" "}
                    {inspect ? "Review → Preview" : "Preview"} to see it
                    alongside these changes.
                </small>
            )}
        </section>
    );
}
