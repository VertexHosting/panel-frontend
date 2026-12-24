import {
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
} from "react";
import {
    ArrowLeft,
    ChevronRight,
    Monitor,
    Smartphone,
    Play,
    Pencil,
    Plus,
    Server,
    LayoutGrid,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { type previewRequest } from "./runtime/requests";
import { renderExample, renderPage } from "./runtime/interactive";
import { renderBlock } from "./runtime/blocks";
import { interactivePage } from "./visual";
import type { Entry } from "./package";
import type { Design, Page, Block } from "./visual";
import { blockTypes, sampleInstance } from "./design";
import "@/features/extensions/editor/runtime/style.css";
import "./runtime/interactive.css";

function TryPage({
    page,
    instance,
    navigate,
    assets,
    mode,
    style,
    appearance,
}: {
    page: Page;
    instance: boolean;
    navigate: (id: string) => void;
    assets: Entry[];
    mode: "success" | "error";
    style: CSSProperties;
    appearance: string;
}) {
    const paper = useRef<HTMLDivElement>(null);
    const [request, setRequest] = useState<ReturnType<typeof previewRequest>>();
    useLayoutEffect(() => {
        setRequest(undefined);
        const images = new Map<string, string>();
        function imageUrl(path: string) {
            if (images.has(path)) return images.get(path);
            const file = assets.find((asset) => asset.path === path);
            if (!(file?.data instanceof Blob)) return "";
            const url = URL.createObjectURL(file.data);
            images.set(path, url);
            return url;
        }
        // Never run imported JS or contact a backend in the visual builder.
        const dispose = renderPage(
            paper.current,
            page,
            {
                instance: instance ? sampleInstance : null,
                preview: true,
                onRequest: setRequest,
            },
            { navigate, authorize: undefined },
            imageUrl,
            mode,
        );
        return () => {
            dispose();
            for (const url of images.values()) URL.revokeObjectURL(url);
        };
    }, [page, assets, navigate, mode, instance]);
    return (
        <>
            <div
                ref={paper}
                className="vx-paper"
                data-appearance={appearance}
                style={style}
            />
            {request && (
                <details
                    className="xb-request-preview"
                    onToggle={(event) => {
                        const panel = event.currentTarget;
                        if (panel.open)
                            panel.scrollIntoView({ block: "nearest" });
                    }}
                >
                    <summary>
                        <span>Request preview</span>
                        <code>
                            {request.method} {request.path}
                        </code>
                        <ChevronRight size={14} />
                    </summary>
                    <div>
                        <small>Simulated locally. Nothing was sent.</small>
                        {!!Object.keys(request.headers).length && (
                            <pre>
                                {Object.entries(request.headers)
                                    .map(([k, v]) => k + ": " + v)
                                    .join("\n")}
                            </pre>
                        )}
                        {request.body && (
                            <pre>
                                {JSON.stringify(
                                    JSON.parse(request.body),
                                    null,
                                    2,
                                )}
                            </pre>
                        )}
                    </div>
                </details>
            )}
        </>
    );
}

function CanvasBlock({
    page,
    block,
    dynamic,
    assets,
    instance,
    select,
    selected,
    navigate,
}: {
    page: Page;
    block: Block;
    dynamic: boolean;
    assets: Entry[];
    instance: boolean;
    select?: () => void;
    selected: boolean;
    navigate: (id: string) => void;
}) {
    const element = useRef<HTMLDivElement>(null);
    const image =
        block.type === "image"
            ? assets.find((asset) => asset.path === block.path)?.data
            : null;
    useLayoutEffect(() => {
        const url = image instanceof Blob ? URL.createObjectURL(image) : "";
        // Only use our bundled renderer. A loaded package can contain arbitrary JavaScript.
        const server = instance ? sampleInstance : null;
        const content = dynamic
            ? renderExample(block, page, server, navigate, () => url)
            : renderBlock(block, server, navigate, () => url);
        content.inert = !!select;
        element.current?.replaceChildren(content);
        return () => {
            if (url) URL.revokeObjectURL(url);
        };
    }, [page, block, dynamic, image, instance, navigate, select]);
    return (
        <div
            ref={element}
            className="vx-block"
            role={select ? "button" : undefined}
            aria-label={
                select ? "Edit " + blockTypes[block.type].label : undefined
            }
            aria-pressed={select ? selected : undefined}
            tabIndex={select ? 0 : undefined}
            onClick={select}
            onKeyDown={(event) => {
                if (select && ["Enter", " "].includes(event.key)) {
                    event.preventDefault();
                    select();
                }
            }}
        />
    );
}

type Props = {
    design: Design;
    page: Page;
    assets: Entry[];
    selected?: number;
    edit?: (page: string, block?: number | "picker") => void;
    trying?: boolean;
    setTrying?: (value: boolean) => void;
    customized: boolean;
};

export function Canvas({
    design,
    page,
    assets,
    selected,
    edit,
    trying,
    setTrying,
    customized,
}: Props) {
    const [mobile, setMobile] = useState(false);
    const [mode, setMode] = useState<"success" | "error">("success");
    const [history, setHistory] = useState<string[]>([]);
    const [context, setContext] = useState<"workspace" | "instance">();
    const interactive = trying || !edit;
    const target = interactive
        ? (design.pages.find((p) => p.id === history.at(-1)) ?? page)
        : page;
    const instance = context
        ? context === "instance"
        : page.action || page.card;
    const screen = useRef<HTMLDivElement>(null);
    const connected = interactivePage(target);
    const style = { "--vx-accent": design.accent } as CSSProperties;
    const navigate = useCallback(
        (id: string) => {
            if (id && design.pages.some((p) => p.id === id)) {
                setHistory((items) => [...items.slice(-31), id]);
                if (screen.current) screen.current.scrollTop = 0;
            }
        },
        [design.pages],
    );
    useLayoutEffect(() => {
        if (selected === undefined || interactive || !screen.current) return;
        const area = screen.current;
        const block = area.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (!block) return;
        const bounds = area.getBoundingClientRect();
        const pos = block.getBoundingClientRect();
        if (pos.top < bounds.top + 12)
            area.scrollTop += pos.top - bounds.top - 20;
        else if (pos.bottom > bounds.bottom - 12)
            area.scrollTop += Math.min(
                pos.bottom - bounds.bottom + 20,
                pos.top - bounds.top - 20,
            );
    }, [selected, interactive, page.id]);
    return (
        <section className="xb-canvas" aria-label="Live preview">
            <div className="xb-canvas-bar">
                <div className="xb-context">
                    {instance ? <Server size={15} /> : <LayoutGrid size={15} />}
                    <NativeSelect
                        aria-label="Preview context"
                        value={instance ? "instance" : "workspace"}
                        onChange={(event) =>
                            setContext(
                                event.target.value === "instance"
                                    ? "instance"
                                    : "workspace",
                            )
                        }
                    >
                        <option value="workspace">Workspace</option>
                        <option value="instance">{sampleInstance.name}</option>
                    </NativeSelect>
                </div>
                <div
                    className="xb-devices"
                    role="group"
                    aria-label="Preview width"
                >
                    <button
                        type="button"
                        aria-label="Desktop preview"
                        title="Desktop"
                        aria-pressed={!mobile}
                        onClick={() => setMobile(false)}
                    >
                        <Monitor size={15} />
                    </button>
                    <button
                        type="button"
                        aria-label="Mobile preview"
                        title="Mobile"
                        aria-pressed={mobile}
                        onClick={() => setMobile(true)}
                    >
                        <Smartphone size={15} />
                    </button>
                </div>
                {edit && (
                    <Button
                        className="secondary"
                        size="sm"
                        onClick={() => {
                            setHistory([]);
                            setMode("success");
                            if (trying) edit(target.id);
                            else setTrying?.(true);
                        }}
                        disabled={!page.blocks.length}
                    >
                        {trying ? (
                            <>
                                <Pencil /> Edit
                            </>
                        ) : (
                            <>
                                <Play /> Try it
                            </>
                        )}
                    </Button>
                )}
            </div>
            <div className="xb-screen" ref={screen}>
                <div className="xb-device" data-mobile={mobile}>
                    <div className="xb-crumb">
                        {interactive && !!history.length && (
                            <button
                                type="button"
                                onClick={() => setHistory(history.slice(0, -1))}
                                aria-label="Previous preview page"
                            >
                                <ArrowLeft size={15} />
                            </button>
                        )}
                        <span>
                            {interactive && history.length
                                ? page.title
                                : instance
                                  ? page.card
                                      ? "Overview"
                                      : "Instance"
                                  : "Workspace"}
                        </span>
                        <ChevronRight size={13} />
                        <strong>{target.title || "Untitled page"}</strong>
                    </div>
                    {interactive && connected ? (
                        <TryPage
                            style={style}
                            appearance={design.appearance}
                            page={target}
                            instance={instance}
                            navigate={navigate}
                            assets={assets}
                            mode={mode}
                        />
                    ) : target.blocks.length ? (
                        <div
                            className="vx-paper"
                            data-appearance={design.appearance}
                            style={style}
                        >
                            {target.blocks.map((block, index) => (
                                <CanvasBlock
                                    key={target.id + "/" + index}
                                    block={block}
                                    dynamic={connected}
                                    page={target}
                                    instance={instance}
                                    assets={assets}
                                    select={
                                        interactive
                                            ? undefined
                                            : () => edit?.(page.id, index)
                                    }
                                    selected={index === selected}
                                    navigate={navigate}
                                />
                            ))}
                        </div>
                    ) : edit ? (
                        <button
                            type="button"
                            className="xb-add-first"
                            onClick={() => edit(target.id, "picker")}
                        >
                            <Plus size={24} />
                            Add your first block
                        </button>
                    ) : (
                        <p className="muted">This page is empty.</p>
                    )}
                </div>
            </div>
            {interactive && target.blocks.some((b) => b.type === "request") ? (
                <div className="xb-simulation">
                    <span>Sample response</span>
                    <div
                        className="xb-devices"
                        role="group"
                        aria-label="Simulate requests"
                    >
                        <button
                            type="button"
                            aria-pressed={mode === "success"}
                            onClick={() => setMode("success")}
                        >
                            Success
                        </button>
                        <button
                            type="button"
                            aria-pressed={mode === "error"}
                            onClick={() => setMode("error")}
                        >
                            Error
                        </button>
                    </div>
                </div>
            ) : (
                <p className="xb-hint">
                    {customized
                        ? "Canvas shows standard blocks. Use Preview on the review screen to run custom code."
                        : interactive
                          ? "Interactive preview · Sample data only"
                          : connected
                            ? "Edit mode shows all blocks with sample data. Try it to test the flow."
                            : "Select a block to edit it. Use Try it to interact with the page."}
                </p>
            )}
        </section>
    );
}
