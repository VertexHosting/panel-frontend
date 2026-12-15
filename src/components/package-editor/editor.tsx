"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "motion/react";
import {
    ArrowLeft,
    Box,
    Braces,
    Cable,
    Check,
    ChevronDown,
    Download,
    FileCode2,
    FolderOpen,
    LoaderCircle,
    Package,
    Save,
    SquareTerminal,
    Upload,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import { bytes } from "@/lib/node-telemetry";
import { Confirm, ErrorNotice } from "../common";
import type { SavedBlueprint } from "../blueprint-library";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Application, General, Ports } from "./settings";
import { Variables } from "./variables";
import { Installer, PackageFiles } from "./files";
import {
    build,
    download,
    openPackage,
    readManifest,
    starter,
    unpack,
    writeManifest,
    type Draft,
    type Entry,
    type Manifest,
    type Opened,
} from "./package";
import "./editor.css";

const sections = [
    ["Package", Package],
    ["Application", Box],
    ["Installation", SquareTerminal],
    ["Variables", Braces],
    ["Ports", Cable],
    ["Files", FolderOpen],
    ["Blueprint.toml", FileCode2],
] as const;
type Section = (typeof sections)[number][0];
type Operation = "open" | "validate" | "download" | "save" | "replace";

export function Editor({ id, source }: { id?: string; source: Opened | null }) {
    const router = useRouter();
    const { access } = useAuth();
    const [original, setOriginal] = useState(
        id && source?.sha256
            ? { id, sha256: source.sha256, filename: source.filename }
            : null,
    );
    const [draft, setDraft] = useState<Draft>(() =>
        source ? unpack(source) : starter,
    );
    const [disabledSections, setDisabledSections] = useState<Partial<Manifest>>(
        {},
    );
    const [section, setSection] = useState<Section>("Package");
    const [busy, setBusy] = useState<Operation | null>(null);
    const [error, setError] = useState("");
    const [archive, setArchive] = useState<File>();
    const [dirty, setDirty] = useState(false);
    const [replacing, setReplacing] = useState(false);
    const [pending, setPending] = useState<File>();
    const fileInput = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!dirty) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        function leave(event: MouseEvent) {
            const link =
                event.target instanceof Element
                    ? event.target.closest("a[href]")
                    : null;
            if (
                !link ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                link.hasAttribute("download") ||
                link.getAttribute("target") === "_blank"
            )
                return;
            if (
                !window.confirm(
                    "Leave the editor and discard your unsaved changes?",
                )
            ) {
                event.preventDefault();
                event.stopPropagation();
            }
        }
        window.addEventListener("beforeunload", warn);
        document.addEventListener("click", leave, true);
        return () => {
            window.removeEventListener("beforeunload", warn);
            document.removeEventListener("click", leave, true);
        };
    }, [dirty]);

    const parsed = useMemo(() => {
        try {
            return { model: readManifest(draft.manifest), error: "" };
        } catch (e) {
            return { model: undefined, error: (e as Error).message };
        }
    }, [draft.manifest]);

    function update(patch: Partial<Draft>) {
        setDraft((current) => ({ ...current, ...patch }));
        setDirty(true);
        setError("");
        setArchive(undefined);
    }
    function commit(files: Entry[], patch?: Partial<Manifest>) {
        if (!patch) return update({ files });
        if (!parsed.model) return;
        try {
            update({
                files,
                manifest: writeManifest({ ...parsed.model, ...patch }),
            });
        } catch (e) {
            setError((e as Error).message);
        }
    }
    function change(patch: Partial<Manifest>) {
        // Keep switched-off sections outside the exported manifest until the user re-enables them.
        for (const key of [
            "environment",
            "requirements",
            "application",
            "installation",
        ] as const) {
            if (
                Object.hasOwn(patch, key) &&
                !patch[key] &&
                parsed.model?.[key]
            ) {
                const previous = parsed.model[key];
                setDisabledSections((sections) => ({
                    ...sections,
                    [key]: previous,
                }));
            }
        }
        commit(draft.files, patch);
    }

    async function load(file: File) {
        setBusy("open");
        setError("");
        try {
            const next = await openPackage(file);
            setDraft(next);
            setDisabledSections({});
            setSection("Package");
            setOriginal(null);
            setArchive(undefined);
            setDirty(false);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(null);
            setPending(undefined);
        }
    }

    async function run(operation: Exclude<Operation, "open">) {
        if (busy) return;
        setBusy(operation);
        setError("");
        try {
            const file = archive ?? (await build(draft));
            setArchive(file);
            if (operation === "validate") {
                toast.success("Package validated · " + bytes(file.size));
                return;
            }
            if (operation === "download") return download(file, file.name);
            if (file.size > 10_000_000)
                throw new Error(
                    "This package exceeds the 10 MB library limit. Download it or remove assets before saving.",
                );
            const replacing = operation === "replace";
            if (replacing && !original)
                throw new Error(
                    "Reopen the original package before replacing it.",
                );
            const path =
                replacing && original
                    ? "/blueprints/" +
                      original.id +
                      "?expected_sha256=" +
                      original.sha256
                    : "/blueprints";
            const form = new FormData();
            form.set("blueprint", file);
            const saved = await api<SavedBlueprint>(
                path,
                replacing ? "PUT" : "POST",
                form,
            );
            setDirty(false);
            setOriginal({
                id: saved.id,
                sha256: saved.sha256,
                filename: saved.filename,
            });
            toast.success(
                replacing
                    ? "Original package replaced"
                    : "Package saved to the library",
            );
            router.replace("/admin/blueprints");
        } catch (e) {
            if (operation === "replace") throw e;
            setError((e as Error).message);
        } finally {
            setBusy(null);
        }
    }
    const model = parsed.model;
    const props = model ? { model, change, disabledSections } : null;
    const counts: Partial<Record<Section, number>> = {
        Files: draft.files.length,
        Variables: Object.keys(model?.variables ?? {}).length,
        Ports: model?.network?.ports?.length ?? 0,
    };
    const replaceAllowed =
        original && allowed(access, 165) && allowed(access, 162);
    return (
        <div className="pe" aria-busy={!!busy}>
            <Link className="back-link" href="/admin/blueprints">
                <ArrowLeft size={15} />
                Blueprints
            </Link>
            <div className="pe-header">
                <div>
                    <h1>Package editor</h1>
                    <div className="pe-state">
                        {archive && <Check size={14} />}
                        <span>
                            {draft.filename || "Untitled"}
                            {dirty ? " · Unsaved" : ""}
                            {archive
                                ? " · Validated · " + bytes(archive.size)
                                : ""}
                        </span>
                    </div>
                </div>
                <div className="pe-actions">
                    <input
                        ref={fileInput}
                        hidden
                        type="file"
                        accept=".vbp"
                        aria-label="Open local package"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) {
                                if (dirty) setPending(file);
                                else void load(file);
                            }
                        }}
                    />
                    <Button
                        className="secondary"
                        disabled={!!busy}
                        onClick={() => fileInput.current?.click()}
                    >
                        {busy === "open" ? (
                            <LoaderCircle className="spin" />
                        ) : (
                            <Upload />
                        )}
                        Open file
                    </Button>
                    <Button
                        className="secondary"
                        disabled={!!busy}
                        onClick={() => void run("validate")}
                    >
                        {busy === "validate" ? (
                            <LoaderCircle className="spin" />
                        ) : (
                            <Check />
                        )}
                        Validate
                    </Button>
                    <Button
                        className="secondary"
                        disabled={!!busy}
                        onClick={() => void run("download")}
                    >
                        {busy === "download" ? (
                            <LoaderCircle className="spin" />
                        ) : (
                            <Download />
                        )}
                        Download
                    </Button>
                    <div className={replaceAllowed ? "pe-split" : ""}>
                        <Button
                            disabled={!!busy}
                            onClick={() => void run("save")}
                        >
                            {busy === "save" || busy === "replace" ? (
                                <LoaderCircle className="spin" />
                            ) : (
                                <Save />
                            )}
                            {original ? "Save as copy" : "Save to library"}
                        </Button>
                        {replaceAllowed && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        disabled={!!busy}
                                        size="icon"
                                        aria-label="More save options"
                                    >
                                        <ChevronDown />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem
                                        onSelect={() => setReplacing(true)}
                                    >
                                        Replace original…
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </div>
                </div>
            </div>
            {error && <ErrorNotice message={error} />}
            {section !== "Blueprint.toml" && draft.manifest.includes("#") && (
                <p className="pe-format-note">
                    Form edits reformat TOML and remove comments. To keep them,
                    edit{" "}
                    <button
                        type="button"
                        onClick={() => setSection("Blueprint.toml")}
                    >
                        Blueprint.toml
                    </button>{" "}
                    directly.
                </p>
            )}
            <div className="pe-layout">
                <nav aria-label="Package sections">
                    {sections.map(([key, Icon]) => (
                        <button
                            type="button"
                            key={key}
                            aria-current={section === key ? "page" : undefined}
                            onClick={() => setSection(key)}
                        >
                            <Icon size={16} />
                            {key}
                            {counts[key] !== undefined && (
                                <small>{counts[key]}</small>
                            )}
                        </button>
                    ))}
                </nav>
                <fieldset
                    disabled={!!busy}
                    key={section}
                    className="surface-panel pe-panel"
                >
                    <legend className="sr-only">{section}</legend>
                    {section === "Blueprint.toml" ? (
                        <div className="pe-section">
                            <div className="pe-bar">
                                <h2>Blueprint.toml</h2>
                                <small>
                                    {bytes(new Blob([draft.manifest]).size)} /
                                    64 KiB
                                </small>
                            </div>
                            <small>
                                Form edits reformat TOML and remove comments.
                                Edit here to preserve the original formatting.
                            </small>
                            <Textarea
                                aria-label="Blueprint.toml"
                                className="pe-code pe-toml"
                                spellCheck={false}
                                autoCorrect="off"
                                autoCapitalize="off"
                                value={draft.manifest}
                                onChange={(event) => {
                                    setDisabledSections({});
                                    update({ manifest: event.target.value });
                                }}
                            />
                            {parsed.error && (
                                <ErrorNotice message={parsed.error} />
                            )}
                        </div>
                    ) : section === "Files" ? (
                        <PackageFiles
                            files={draft.files}
                            model={model}
                            commit={commit}
                        />
                    ) : !props ? (
                        <div className="pe-section">
                            <ErrorNotice message={parsed.error} />
                            <Button
                                className="secondary"
                                onClick={() => setSection("Blueprint.toml")}
                            >
                                Edit Blueprint.toml
                            </Button>
                        </div>
                    ) : (
                        <>
                            {section === "Package" && (
                                <General
                                    {...props}
                                    files={draft.files}
                                    filename={draft.filename}
                                    setFilename={(filename) =>
                                        update({ filename })
                                    }
                                />
                            )}
                            {section === "Application" && (
                                <Application {...props} />
                            )}
                            {section === "Installation" && (
                                <Installer
                                    {...props}
                                    files={draft.files}
                                    commit={commit}
                                />
                            )}
                            {section === "Variables" && (
                                <Variables {...props} />
                            )}
                            {section === "Ports" && <Ports {...props} />}
                        </>
                    )}
                </fieldset>
            </div>
            <AnimatePresence>
                {pending && (
                    <Confirm
                        key="open"
                        title="Discard unsaved changes?"
                        description={
                            "Opening " +
                            pending.name +
                            " will replace your current draft."
                        }
                        action="Open file"
                        onClose={() => setPending(undefined)}
                        onConfirm={() => load(pending)}
                    />
                )}
                {replacing && original && (
                    <Confirm
                        key="replace"
                        title="Replace the original package?"
                        description={
                            "This overwrites " +
                            original.filename +
                            " in the library. Future installations will use the new contents. Existing instances stay unchanged."
                        }
                        action="Replace original"
                        confirmation={original.filename}
                        onClose={() => setReplacing(false)}
                        onConfirm={() => run("replace")}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
