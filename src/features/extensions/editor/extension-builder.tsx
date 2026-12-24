import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { AnimatePresence } from "motion/react";
import {
    ArrowLeft,
    ArrowRight,
    ChevronRight,
    Copy,
    LayoutGrid,
    MoreHorizontal,
    Pencil,
    Plus,
    Redo2,
    Trash2,
    Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { Confirm } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { addPage, designIssue, nameToId, newBlock } from "./design";
import { BlockEditor } from "./block-editor";
import { BlockList, BlockPicker } from "./block-list";
import { Placements, Style } from "./page-settings";
import { Canvas } from "./canvas";
import {
    interactivePage,
    projectFiles,
    toDraft,
    type Block,
    type Design,
    type LayoutRuntime,
    type Page,
} from "./visual";
import { maxBytes, type Draft, type Entry } from "./package";
import { TemplateGallery } from "./gallery";
import { isNamed, renameReferences, uniqueName, pageRequests } from "./actions";

type Props = {
    draft: Draft;
    design: Design;
    runtime: LayoutRuntime;
    edit: (draft: Draft) => void;
    start: (design: Design) => void;
    children: ReactNode;
    busy: boolean;
    installed: boolean;
};
type Panel = "Content" | "Placement" | "Style";
const panels: Panel[] = ["Content", "Placement", "Style"];

function imagePaths(design: Design) {
    return new Set(
        design.pages.flatMap((p) =>
            p.blocks.flatMap((b) => (b.type === "image" ? [b.path] : [])),
        ),
    );
}

export function ExtensionBuilder({
    draft,
    design,
    runtime,
    edit,
    start,
    children,
    busy,
    installed,
}: Props) {
    const [stage, setStage] = useState<"build" | "templates" | "review">(
        "build",
    );
    const [active, setActive] = useState(design.pages[0].id);
    const [panel, setPanel] = useState<Panel>("Content");
    const [selected, select] = useState<number | "picker">();
    const [deleting, setDeleting] = useState(false);
    const [trying, setTrying] = useState(false);
    const tools = useRef<HTMLDivElement>(null);
    const [past, setPast] = useState<Draft[]>([]);
    const [future, setFuture] = useState<Draft[]>([]);
    const previousInput = useRef<Element | null>(null);
    useLayoutEffect(() => {
        if (tools.current) tools.current.scrollTop = 0;
    }, [active, panel, selected]);
    const project = useMemo(
        () => projectFiles(draft, design, runtime),
        [draft, design, runtime],
    );
    const customAssets = project.assets.filter(
        (file) =>
            Object.hasOwn(runtime.interactive, file.path) &&
            runtime.interactive[file.path] !== file.data,
    );
    const customized =
        customAssets.length > 0 ||
        Object.entries(runtime).some(
            ([key, value]) =>
                value !== project.runtime[key as keyof LayoutRuntime],
        );
    const connected = design.pages.some(interactivePage);
    const page = design.pages.find((p) => p.id === active) ?? design.pages[0];
    const index =
        typeof selected === "number" && page.blocks[selected]
            ? selected
            : undefined;
    const issue = designIssue(design, project.assets);

    function change(next: Design, asset?: Entry) {
        if (!connected && next.pages.some(interactivePage)) {
            if (customAssets.length)
                return toast.error(
                    "Rename " +
                        customAssets[0].path +
                        " in Advanced mode first. Interactive pages use this filename.",
                );
            if (project.runtime.app !== runtime.app)
                return toast.error(
                    "This layout uses custom app.js code. Add requests in Advanced mode to keep it running.",
                );
        }
        const retireRuntime =
            connected && !customized && !next.pages.some(interactivePage);
        const used = imagePaths(next);
        const before = imagePaths(design);
        // Keep custom files. Retire uploaded images only after their last block is gone.
        const assets = project.assets.filter((file) => {
            if (
                retireRuntime &&
                Object.hasOwn(runtime.interactive, file.path) &&
                runtime.interactive[file.path] === file.data
            )
                return false;
            return (
                !file.path.startsWith("images/visual-") ||
                !before.has(file.path) ||
                used.has(file.path)
            );
        });
        if (asset) assets.push(asset);
        const updated = toDraft(next, project.runtime, assets);
        if (
            asset &&
            new Blob([
                updated.manifest,
                ...updated.files.map((file) => file.data),
            ]).size > maxBytes
        ) {
            toast.error(
                "This image would take the extension over 10 MB. Choose a smaller image.",
            );
            return;
        }
        setTrying(false);
        const focused = document.activeElement;
        const input =
            focused instanceof HTMLInputElement ||
            focused instanceof HTMLTextAreaElement
                ? focused
                : null;
        if (!input || input !== previousInput.current)
            setPast((previous) => [...previous.slice(-39), draft]);
        previousInput.current = input;
        setFuture([]);
        edit(updated);
    }
    function undo(redo = false) {
        const list = redo ? future : past;
        const restore = list.at(-1);
        if (!restore) return;
        previousInput.current = null;
        if (redo) {
            setPast([...past, draft]);
            setFuture(future.slice(0, -1));
        } else {
            setFuture([...future, draft]);
            setPast(past.slice(0, -1));
        }
        select(undefined);
        setTrying(false);
        edit(restore);
    }
    useEffect(() => {
        function shortcut(e: KeyboardEvent) {
            if (
                stage !== "build" ||
                busy ||
                deleting ||
                e.target instanceof HTMLInputElement ||
                e.target instanceof HTMLTextAreaElement
            )
                return;
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
                e.preventDefault();
                undo(e.shiftKey);
            }
        }
        window.addEventListener("keydown", shortcut);
        return () => window.removeEventListener("keydown", shortcut);
    });
    function updatePage(next: Page, asset?: Entry) {
        change(
            {
                ...design,
                pages: design.pages.map((p) => (p.id === page.id ? next : p)),
            },
            asset,
        );
    }
    function choose(
        id: string,
        tab: Panel = "Content",
        block?: number | "picker",
    ) {
        setTrying(false);
        setActive(id);
        setPanel(tab);
        select(block);
    }
    function revealTools() {
        requestAnimationFrame(() => {
            const el = tools.current;
            if (el && getComputedStyle(el).order === "2") {
                el.scrollIntoView({ block: "start" });
            }
        });
    }
    function create(copy = false, linked = false) {
        const added = addPage(
            design.pages,
            project.assets,
            copy ? page : undefined,
        );
        let pages = design.pages;
        if (linked && index !== undefined) {
            added.sidebar = false;
            pages = pages.map((p) =>
                p === page
                    ? {
                          ...page,
                          blocks: page.blocks.map((block, i) =>
                              i === index && block.type === "button"
                                  ? { ...block, target: added.id }
                                  : block,
                          ),
                      }
                    : p,
            );
        }
        change({ ...design, pages: [...pages, added] });
        choose(added.id, "Placement");
    }
    function deletePage() {
        const linked = design.pages.find(
            (p) =>
                p !== page &&
                p.blocks.some(
                    (b) => b.type === "button" && b.target === page.id,
                ),
        );
        if (linked)
            return toast.error(
                "Change the button on “" +
                    linked.title +
                    "” that links here first.",
            );
        setDeleting(true);
    }
    function move(from: number, to: number) {
        if (from === to || from < 0 || to < 0 || to >= page.blocks.length)
            return;
        const blocks = page.blocks.slice();
        blocks.splice(to, 0, ...blocks.splice(from, 1));
        updatePage({ ...page, blocks });
        if (index !== undefined) select(to);
    }
    function insert(block: Block, at = page.blocks.length) {
        const blocks = page.blocks.slice();
        blocks.splice(at, 0, block);
        updatePage({ ...page, blocks });
        select(at);
    }
    function updateBlock(index: number, next: Block, asset?: Entry) {
        const previous = page.blocks[index];
        const renamed =
            isNamed(previous) && isNamed(next) && next.name !== previous.name;
        const blocks = page.blocks.map((block, i) => {
            const item = i === index ? next : block;
            return renamed ? renameReferences(item, previous, next.name) : item;
        });
        updatePage({ ...page, blocks }, asset);
    }
    function duplicateBlock(index: number) {
        const block = page.blocks[index];
        if (!isNamed(block)) return insert(block, index + 1);
        const name = uniqueName(page.blocks, block.name.slice(0, 42));
        insert(renameReferences({ ...block, name }, block, name), index + 1);
    }
    function editName(name: string) {
        const auto = !installed && nameToId(design.name) === design.id;
        change({ ...design, name, id: auto ? nameToId(name) : design.id });
    }

    function inspector() {
        if (panel === "Placement")
            return <Placements page={page} update={updatePage} />;
        if (panel === "Style") return <Style design={design} update={change} />;
        if (selected === "picker")
            return (
                <BlockPicker
                    back={() => select(undefined)}
                    add={(type) =>
                        insert(
                            newBlock(
                                type,
                                design.pages.find((p) => p.id !== page.id)
                                    ?.id ?? "",
                                page.blocks,
                            ),
                        )
                    }
                />
            );
        if (index === undefined)
            return (
                <BlockList
                    blocks={page.blocks}
                    open={select}
                    move={move}
                    add={() => select("picker")}
                />
            );
        return (
            <BlockEditor
                key={page.id + "/" + index}
                page={page}
                pages={design.pages}
                index={index}
                back={() => select(undefined)}
                update={(block, asset) => updateBlock(index, block, asset)}
                createTarget={() => create(false, true)}
                move={(to) => move(index, to)}
                remove={() => {
                    updatePage({
                        ...page,
                        blocks: page.blocks.filter((_, i) => i !== index),
                    });
                    select(undefined);
                }}
                duplicate={() => duplicateBlock(index)}
            />
        );
    }

    const canvasProps = { design, page, assets: project.assets, customized };
    if (stage === "templates")
        return (
            <TemplateGallery back={() => setStage("build")} onChoose={start} />
        );
    if (stage === "review")
        return (
            <section className="xb-review">
                <div className="xb-bar">
                    <Button
                        className="secondary"
                        onClick={() => setStage("build")}
                    >
                        <ArrowLeft /> Edit design
                    </Button>
                    {!issue && <div className="pe-actions">{children}</div>}
                </div>
                <div className="xb-body">
                    <div className="xb-inspector xb-review-settings">
                        <h2>Review extension</h2>
                        <Label>
                            Extension name
                            <Input
                                value={design.name}
                                maxLength={80}
                                onChange={(event) =>
                                    editName(event.target.value)
                                }
                            />
                        </Label>
                        <Label>
                            Extension ID
                            <Input
                                value={design.id}
                                spellCheck={false}
                                maxLength={80}
                                onChange={(event) =>
                                    change({
                                        ...design,
                                        id: event.target.value,
                                    })
                                }
                            />
                        </Label>
                        <Label>
                            Version
                            <Input
                                value={design.version}
                                spellCheck={false}
                                maxLength={80}
                                onChange={(event) =>
                                    change({
                                        ...design,
                                        version: event.target.value,
                                    })
                                }
                            />
                        </Label>
                        {issue ? (
                            <div className="xb-issue" role="alert">
                                {issue.message}
                                {issue.page && (
                                    <button
                                        type="button"
                                        className="xb-link"
                                        onClick={() => {
                                            choose(
                                                issue.page!,
                                                issue.placement
                                                    ? "Placement"
                                                    : "Content",
                                                issue.index,
                                            );
                                            setStage("build");
                                            revealTools();
                                        }}
                                    >
                                        Fix this <ArrowRight size={14} />
                                    </button>
                                )}
                            </div>
                        ) : (
                            <p>
                                New installations start disabled. Set up access
                                and enable the extension when you’re ready.
                            </p>
                        )}
                        {design.pages.some(
                            (p) => pageRequests(p).length > 0,
                        ) && (
                            <div className="xb-api-note">
                                <h3>Connect a backend</h3>
                                <p>
                                    Install the extension, then choose Connect
                                    backend from its menu before enabling it.
                                    Previews only use sample data.
                                </p>
                                {design.pages.flatMap((p) =>
                                    pageRequests(p).map((r, i) => (
                                        <code key={p.id + "/" + i}>
                                            {r.method} {r.path}
                                        </code>
                                    )),
                                )}
                            </div>
                        )}
                        <h3>Pages and placements</h3>
                        <div className="xb-summary">
                            {design.pages.map((p) => (
                                <button
                                    type="button"
                                    key={p.id}
                                    aria-pressed={p === page}
                                    onClick={() => choose(p.id)}
                                >
                                    <span>
                                        <strong>
                                            {p.title || "Untitled page"}
                                        </strong>
                                        <small>
                                            {[
                                                p.sidebar && "Sidebar",
                                                p.action && "Action",
                                                p.card && "Overview card",
                                            ]
                                                .filter(Boolean)
                                                .join(" · ") || "Linked page"}
                                        </small>
                                    </span>
                                    <ChevronRight size={15} />
                                </button>
                            ))}
                        </div>
                    </div>
                    <Canvas key={page.id} {...canvasProps} />
                </div>
            </section>
        );
    return (
        <section className="xb-design">
            <div className="xb-bar">
                <div className="xb-name">
                    <Button
                        className="secondary"
                        size="icon"
                        aria-label="Choose another template"
                        title="Templates"
                        onClick={() => setStage("templates")}
                    >
                        <LayoutGrid />
                    </Button>
                    <label>
                        <Input
                            aria-label="Extension name"
                            value={design.name}
                            maxLength={80}
                            placeholder="Extension name"
                            onChange={(e) => editName(e.target.value)}
                        />
                        <Pencil size={14} />
                    </label>
                </div>
                <div className="xb-bar-tools">
                    <Button
                        variant="ghost"
                        size="icon"
                        title="Undo"
                        aria-label="Undo"
                        disabled={!past.length}
                        onClick={() => undo()}
                    >
                        <Undo2 />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        title="Redo"
                        aria-label="Redo"
                        disabled={!future.length}
                        onClick={() => undo(true)}
                    >
                        <Redo2 />
                    </Button>
                    <Button
                        onClick={() => {
                            setTrying(false);
                            setStage("review");
                        }}
                    >
                        Review <ArrowRight />
                    </Button>
                </div>
            </div>
            <div className="xb-body">
                <div
                    className="xb-inspector"
                    ref={tools}
                    onPointerDownCapture={() => setTrying(false)}
                    onFocusCapture={() => setTrying(false)}
                >
                    <div className="xb-page-tools">
                        <NativeSelect
                            aria-label="Page"
                            value={page.id}
                            onChange={(event) => choose(event.target.value)}
                        >
                            {design.pages.map((item) => (
                                <option key={item.id} value={item.id}>
                                    {item.title || "Untitled page"}
                                </option>
                            ))}
                        </NativeSelect>
                        <Button
                            className="secondary"
                            size="icon"
                            title="Add page"
                            aria-label="Add page"
                            onClick={() => create()}
                        >
                            <Plus />
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Page options"
                                >
                                    <MoreHorizontal />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                    onSelect={() =>
                                        choose(page.id, "Placement")
                                    }
                                >
                                    <Pencil /> Rename page
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => create(true)}>
                                    <Copy /> Duplicate page
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    disabled={design.pages.length < 2}
                                    onSelect={deletePage}
                                >
                                    <Trash2 /> Delete page
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                    <div
                        className="xb-tabs"
                        role="group"
                        aria-label="Page tools"
                    >
                        {panels.map((item) => (
                            <button
                                type="button"
                                key={item}
                                aria-pressed={panel === item}
                                onClick={() => choose(page.id, item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                    {inspector()}
                </div>
                <Canvas
                    key={page.id}
                    {...canvasProps}
                    selected={index}
                    trying={trying}
                    setTrying={setTrying}
                    edit={(id, block) => {
                        choose(id, "Content", block);
                        revealTools();
                    }}
                />
            </div>
            <AnimatePresence>
                {deleting && (
                    <Confirm
                        title="Delete this page?"
                        description={
                            "This removes “" +
                            page.title +
                            "” and its blocks from the draft."
                        }
                        action="Delete page"
                        onClose={() => setDeleting(false)}
                        onConfirm={() => {
                            const pages = design.pages.filter(
                                (p) => p !== page,
                            );
                            change({ ...design, pages });
                            choose(pages[0].id);
                            setDeleting(false);
                        }}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
