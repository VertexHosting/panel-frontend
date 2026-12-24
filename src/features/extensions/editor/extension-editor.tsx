"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import {
    ArrowLeft,
    Braces,
    Copy,
    Eye,
    FolderOpen,
    LayoutPanelTop,
    LoaderCircle,
    Package,
    PanelsTopLeft,
    X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { download } from "@/lib/download";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { FormDialog } from "@/components/forms/form-dialog";
import {
    PackageHeader,
    PackageActions,
} from "@/components/package-editor/header";
import { Toggle } from "@/components/package-editor/fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/session";
import { extensionPermissions, upload } from "@/features/extensions/management";
import { useExtensions } from "@/features/extensions/registry";
import { TemplateGallery } from "./gallery";
import { ExtensionBuilder } from "./extension-builder";
import { readDesign, toDraft, type Design, type LayoutRuntime } from "./visual";
import { Details, Pages, Placements } from "./fields";
import { Files, Source } from "./files";
import {
    build,
    filename,
    maxBytes,
    parse,
    serialize,
    unpack,
    type Draft,
    type Opened,
} from "./package";
import { Preview } from "./preview";
import { starter } from "./starter";
import "@/features/instances/instances.css";
import "@/components/package-editor/editor.css";
import "./editor.css";
import "@/components/package-editor/mode.css";
import "./builder.css";
import "./request-editor.css";

const sections = [
    ["Package", Package],
    ["Pages", PanelsTopLeft],
    ["Placements", LayoutPanelTop],
    ["Files", FolderOpen],
    ["manifest.json", Braces],
] as const;
type Section = (typeof sections)[number][0];
type Action = "save" | "replace" | "validate" | "preview" | "download";
type Original = {
    id: string;
    revision: string;
    enabled: boolean;
    slug: string;
};

export function ExtensionEditor({
    id,
    runtime,
}: {
    id?: string;
    runtime: LayoutRuntime;
}) {
    const { access } = useAuth();
    const permissions = extensionPermissions(access);
    const canEdit =
        hasPermission(access, Permission.ExtensionsView) && permissions.install;
    const stored = useApiData<Opened>(
        canEdit && id
            ? "/extensions/" + encodeURIComponent(id) + "/editor"
            : null,
    );
    if (!canEdit)
        return (
            <ErrorNotice message="You need permission to view and install extensions to open the editor." />
        );
    if (id && !stored.data)
        return stored.error ? (
            <ErrorNotice message={stored.error} retry={stored.refresh} />
        ) : (
            <Skeleton />
        );
    const source = stored.data;
    return (
        <Editor
            runtime={runtime}
            document={source}
            manage={permissions.manage}
            original={
                id && source?.revision
                    ? {
                          id,
                          revision: source.revision,
                          enabled: source.enabled,
                          slug: source.manifest.id,
                      }
                    : undefined
            }
        />
    );
}

function Editor({
    runtime,
    document,
    original,
    manage,
}: {
    runtime: LayoutRuntime;
    document: Opened | null;
    original?: Original;
    manage: boolean;
}) {
    const router = useRouter();
    const registry = useExtensions();
    const [draft, setDraft] = useState<Draft>(() =>
        document ? unpack(document) : starter(runtime.bridge),
    );
    const design = useMemo(() => readDesign(draft), [draft]);
    const [advanced, setAdvanced] = useState(!!document && !design);
    const [fresh, setFresh] = useState(!document);
    const [source, setSource] = useState(original);
    const [dirty, setDirty] = useState(false);
    const [section, show] = useState<Section>("Package");
    const [busy, setBusy] = useState<Action | "open" | null>(null);
    const [error, setError] = useState("");
    const [archive, setArchive] = useState<File>();
    const [preview, setPreview] = useState<string>();
    const [copy, setCopy] = useState(false);
    const [selected, select] = useState("");
    const [formatVersion, reload] = useState(0);
    // Opening another file or starting over must also discard the previous undo stack.
    const [documentKey, resetBuilder] = useState(0);
    const { model, problem } = useMemo(() => {
        try {
            return { model: parse(draft.manifest) };
        } catch (err) {
            return { problem: (err as Error).message };
        }
    }, [draft.manifest]);
    const html = draft.files
        .filter((f) => f.path.endsWith(".html"))
        .map((f) => f.path);
    const replaceAllowed =
        !!source && source.slug === model?.id && (!source.enabled || manage);
    function edit(next: Draft) {
        setFresh(false);
        setDraft(next);
        setDirty(true);
        setArchive(undefined);
        setError("");
        setPreview(undefined);
    }
    function sectionFor(section: Section) {
        show(section);
        setPreview(undefined);
    }
    async function load(file: File) {
        setBusy("open");
        setError("");
        try {
            if (file.size > maxBytes)
                throw new Error("Choose a .vpx package up to 10 MB.");
            const opened = await api<Opened>(
                "/extensions/editor/open",
                "POST",
                file,
            );
            const next = unpack(opened);
            setDraft(next);
            resetBuilder((key) => key + 1);
            setAdvanced(!readDesign(next));
            setFresh(false);
            setSource(undefined);
            select("");
            setDirty(false);
            setArchive(undefined);
            sectionFor("Package");
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    }
    async function save(file: File, replace = false) {
        if (replace && !replaceAllowed)
            throw new Error(
                "This installation cannot be replaced with the current draft.",
            );
        await upload(file, replace ? source : undefined);
        setDirty(false);
        void registry.refresh();
        toast.success(
            replace
                ? "Extension replaced"
                : "Extension installed. Review access before enabling it.",
        );
        router.replace("/admin/extensions");
    }
    async function run(action: Action) {
        if (busy) return;
        setError("");
        setBusy(action);
        try {
            if (!model) throw new Error("Check manifest.json. " + problem);
            if (action === "save" && source?.slug === model.id) {
                setCopy(true);
                return;
            }
            if (
                action === "preview" &&
                !model.pages.length &&
                !model.slots.length
            )
                throw new Error("Add a page or an overview card to preview.");
            const file = archive ?? (await build(draft));
            setArchive(file);
            switch (action) {
                case "validate":
                    toast.success("Valid extension package");
                    break;
                case "download":
                    download(file, file.name);
                    break;
                case "preview": {
                    const result = await api<{ base_url: string }>(
                        "/extensions/editor/preview",
                        "POST",
                        file,
                    );
                    setPreview(result.base_url);
                    break;
                }
                default:
                    await save(file, action === "replace");
            }
        } catch (err) {
            if (action === "replace") throw err;
            setError((err as Error).message);
        } finally {
            setBusy(null);
        }
    }
    function panel() {
        if (preview && model) return <Preview model={model} base={preview} />;
        if (section === "manifest.json")
            return (
                <div className="pe-section">
                    <div className="pe-bar">
                        <h2>Manifest</h2>
                        <Button
                            className="secondary"
                            disabled={!model}
                            onClick={() => {
                                if (model) {
                                    edit({
                                        ...draft,
                                        manifest: serialize(model),
                                    });
                                    reload((n) => n + 1);
                                }
                            }}
                        >
                            <Braces /> Format JSON
                        </Button>
                    </div>
                    <small>
                        Changes here update the visual fields. File paths are
                        relative to dist/.
                    </small>
                    {problem && <ErrorNotice message={problem} />}
                    <Source
                        key={formatVersion}
                        path="manifest.json"
                        value={draft.manifest}
                        edit={(manifest) => edit({ ...draft, manifest })}
                        validate={() => void run("validate")}
                    />
                </div>
            );
        if (!model)
            return (
                <div className="pe-section">
                    <h2>Check manifest.json</h2>
                    <small>{problem}</small>
                    <Button
                        className="secondary"
                        onClick={() => show("manifest.json")}
                    >
                        Edit manifest
                    </Button>
                </div>
            );
        const fields = {
            model,
            html,
            change: (patch: Partial<typeof model>) =>
                edit({ ...draft, manifest: serialize({ ...model, ...patch }) }),
        };
        switch (section) {
            case "Package":
                return <Details {...fields} />;
            case "Pages":
                return <Pages {...fields} />;
            case "Placements":
                return <Placements {...fields} />;
            case "Files":
                return (
                    <Files
                        draft={draft}
                        edit={edit}
                        selected={selected}
                        select={select}
                        validate={() => void run("validate")}
                    />
                );
        }
    }

    const actions = {
        extension: ".vpx" as const,
        busy,
        run,
        original: source?.slug,
        replaceAllowed,
        replaceDescription:
            "This replaces the installed package and keeps its access and backend settings." +
            (source?.enabled
                ? " The extension will be disabled until you review and enable it again."
                : ""),
    };
    const previewButton = (
        <Button
            className="secondary"
            disabled={!!busy}
            onClick={() =>
                preview ? setPreview(undefined) : void run("preview")
            }
        >
            {busy === "preview" ? (
                <LoaderCircle className="spin" />
            ) : preview ? (
                <X />
            ) : (
                <Eye />
            )}
            {preview ? "Exit preview" : "Preview"}
        </Button>
    );
    function start(design: Design) {
        resetBuilder((key) => key + 1);
        setSource(undefined);
        select("");
        sectionFor("Package");
        edit(toDraft(design, runtime, []));
    }

    return (
        <div className="pe vpx-editor" aria-busy={!!busy}>
            <div className="pe-mode">
                <Link className="back-link" href="/admin/extensions">
                    <ArrowLeft size={15} /> Extensions
                </Link>
                <Toggle
                    label="Advanced mode"
                    value={advanced}
                    disabled={!!busy}
                    set={(value) => {
                        setPreview(undefined);
                        setError("");
                        setAdvanced(value);
                    }}
                />
            </div>
            <PackageHeader
                {...actions}
                title={advanced ? "Extension editor" : "Extension builder"}
                filename={
                    !advanced && fresh ? "New extension" : filename(model)
                }
                archive={archive}
                dirty={dirty}
                load={load}
                openOnly={!advanced}
            >
                {previewButton}
            </PackageHeader>
            {error && <ErrorNotice message={error} />}
            {source?.enabled && !manage && (
                <p className="pe-format-note">
                    Replacing an enabled extension requires permission to manage
                    extensions. You can still save a copy.
                </p>
            )}
            {!advanced ? (
                <>
                    {preview && model && (
                        <div className="xb-hosted">
                            {previewButton}
                            <div className="surface-panel">
                                <Preview model={model} base={preview} />
                            </div>
                        </div>
                    )}
                    <div hidden={!!preview}>
                        <fieldset
                            className="xb"
                            disabled={!!busy}
                            inert={!!busy}
                        >
                            <legend className="sr-only">
                                Visual extension builder
                            </legend>
                            {design ? (
                                <ExtensionBuilder
                                    key={documentKey}
                                    design={design}
                                    draft={draft}
                                    runtime={runtime}
                                    edit={edit}
                                    start={start}
                                    busy={!!busy}
                                    installed={!!source}
                                >
                                    <PackageActions {...actions}>
                                        {previewButton}
                                    </PackageActions>
                                </ExtensionBuilder>
                            ) : fresh ? (
                                <TemplateGallery onChoose={start} />
                            ) : (
                                <div className="surface-panel">
                                    <div className="pe-section">
                                        <h2>Custom extension</h2>
                                        <p className="muted">
                                            This package uses a custom layout.
                                            You can change its settings here and
                                            keep the original files.
                                        </p>
                                        <Button
                                            className="secondary"
                                            onClick={() => setAdvanced(true)}
                                        >
                                            Open Advanced mode
                                        </Button>
                                    </div>
                                    {model ? (
                                        <>
                                            <Details
                                                model={model}
                                                change={(patch) =>
                                                    edit({
                                                        ...draft,
                                                        manifest: serialize({
                                                            ...model,
                                                            ...patch,
                                                        }),
                                                    })
                                                }
                                            />
                                            <Placements
                                                model={model}
                                                html={html}
                                                change={(patch) =>
                                                    edit({
                                                        ...draft,
                                                        manifest: serialize({
                                                            ...model,
                                                            ...patch,
                                                        }),
                                                    })
                                                }
                                            />
                                            <div className="pe-section">
                                                <div className="pe-actions">
                                                    <PackageActions
                                                        {...actions}
                                                    >
                                                        {previewButton}
                                                    </PackageActions>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <ErrorNotice
                                            message={
                                                problem ||
                                                "Check manifest.json in Advanced mode."
                                            }
                                        />
                                    )}
                                </div>
                            )}
                        </fieldset>
                    </div>
                </>
            ) : (
                <div className="pe-layout">
                    <nav aria-label="Extension sections">
                        {sections.map(([name, Icon]) => {
                            const count =
                                name === "Files"
                                    ? draft.files.length
                                    : name === "Pages"
                                      ? model?.pages.length
                                      : name === "Placements"
                                        ? model?.slots.length
                                        : undefined;
                            return (
                                <button
                                    type="button"
                                    key={name}
                                    aria-current={
                                        !preview && section === name
                                            ? "page"
                                            : undefined
                                    }
                                    onClick={() => sectionFor(name)}
                                >
                                    <Icon size={16} />
                                    {name}
                                    {count !== undefined && (
                                        <small>{count}</small>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                    <fieldset
                        className="surface-panel pe-panel"
                        key={preview ? "preview" : section}
                        disabled={!!busy}
                        inert={!!busy}
                    >
                        <legend className="sr-only">
                            {preview ? "Preview" : section}
                        </legend>
                        {panel()}
                    </fieldset>
                </div>
            )}
            <AnimatePresence>
                {copy && model && (
                    <FormDialog
                        title="Save as copy"
                        icon={Copy}
                        description="Choose a unique ID. The copy starts disabled with no users, backend URL or secrets."
                        action="Install copy"
                        onClose={() => setCopy(false)}
                        submit={async (data) => {
                            const id = String(data.get("id")).trim();
                            if (id === source?.slug)
                                throw new Error(
                                    "Choose a different ID for the copy.",
                                );
                            await save(
                                await build({
                                    ...draft,
                                    manifest: serialize({ ...model, id }),
                                }),
                            );
                        }}
                    >
                        <Label>
                            New extension ID
                            <Input
                                name="id"
                                required
                                maxLength={80}
                                defaultValue={model.id.slice(0, 75) + ".copy"}
                                autoComplete="off"
                                spellCheck={false}
                            />
                        </Label>
                    </FormDialog>
                )}
            </AnimatePresence>
        </div>
    );
}
