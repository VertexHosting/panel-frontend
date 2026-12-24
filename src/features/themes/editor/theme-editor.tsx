"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import {
    ArrowLeft,
    Braces,
    Eye,
    FileCode2,
    FolderOpen,
    LoaderCircle,
    Package,
    Palette,
    X,
} from "lucide-react";
import { toast } from "sonner";
import { useApiData } from "@/lib/use-api-data";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { bytes, byteLimit, byteLimits } from "@/lib/sizes";
import { download } from "@/lib/download";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
    PackageHeader,
    PackageActions,
} from "@/components/package-editor/header";
import { Choices, Text, Toggle } from "@/components/package-editor/fields";
import { useAuth } from "@/features/auth/session";
import {
    appearances,
    usePanelConfig,
    type Appearance,
} from "@/features/config/panel-config";
import { ThemeBuilder } from "./theme-builder";
import { readDesign, changeDesign } from "./design";
import { Assets, Colors } from "./fields";
import {
    build,
    openPackage,
    previewDraft,
    readManifest,
    starter,
    unpack,
    upload,
    writeManifest,
    type Draft,
    type Opened,
} from "./package";
import "@/components/package-editor/editor.css";
import "@/components/package-editor/mode.css";
import "./editor.css";
import "./builder.css";

const sections = [
    ["Package", Package],
    ["Colors", Palette],
    ["Assets", FolderOpen],
    ["theme.css", FileCode2],
    ["manifest.json", Braces],
] as const;
type Section = (typeof sections)[number][0];
type Action = "validate" | "save" | "replace" | "download" | "preview";

export function ThemeEditor({ id }: { id?: string }) {
    const { access } = useAuth();
    const permitted =
        hasPermission(access, Permission.ThemesView) &&
        hasPermission(access, Permission.ThemesImport) &&
        (!id || hasPermission(access, Permission.ThemesExport));
    const valid = !id || /^\d+$/.test(id);
    const stored = useApiData<Opened>(
        permitted && valid && id ? "/themes/" + id + "/editor" : null,
    );
    if (!permitted)
        return (
            <ErrorNotice message="Editing requires theme import access. Opening a stored theme also requires export access." />
        );
    if (!valid) return <ErrorNotice message="Invalid theme ID." />;
    if (stored.error)
        return <ErrorNotice message={stored.error} retry={stored.refresh} />;
    if (id && !stored.data) return <Skeleton />;
    return <Editor key={id ?? "new"} id={id} source={stored.data} />;
}

function Editor({ id, source }: { id?: string; source: Opened | null }) {
    const { user, access } = useAuth();
    const { data, preview, setPreview, safeTheme } = usePanelConfig();
    const path = usePathname();
    const router = useRouter();
    const [advanced, setAdvanced] = useState(false);
    const [generation, restart] = useState(0);
    const [section, setSection] = useState<Section>("Package");
    const [original, setOriginal] = useState(source);
    const [draft, setDraft] = useState<Draft>(() =>
        source
            ? unpack(source)
            : starter(
                  user.name || user.username,
                  data?.appearance ?? "desktop",
              ),
    );
    const [archive, setArchive] = useState<File>();
    const [dirty, setDirty] = useState(false);
    const [busy, setBusy] = useState<Action | "open" | null>(null);
    const [error, setError] = useState("");
    const replaceAllowed =
        !!id &&
        !!original?.sha256 &&
        !original.in_use &&
        hasPermission(access, Permission.ThemesUpdate);

    function edit(changes: Partial<Draft>) {
        if (preview?.draft) setPreview(null);
        setDraft((current) => ({ ...current, ...changes }));
        setArchive(undefined);
        setDirty(true);
        setError("");
    }

    async function load(file: File) {
        setBusy("open");
        setError("");
        try {
            const next = await openPackage(file);
            setPreview(null);
            setDraft(next);
            setOriginal(null);
            restart((value) => value + 1);
            setArchive(undefined);
            setDirty(false);
            setSection("Package");
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(null);
        }
    }

    async function run(action: Action) {
        if (busy) return;
        if (action === "preview" && preview?.draft) return setPreview(null);
        setBusy(action);
        setError("");
        try {
            const file = archive ?? (await build(draft));
            setArchive(file);
            if (action === "validate") {
                toast.success("Theme validated · " + bytes(file.size));
                return;
            }
            if (action === "preview")
                return setPreview(await previewDraft(draft, file, path));
            if (action === "download") return download(file, file.name);

            if (action === "replace") {
                if (!replaceAllowed)
                    throw new Error(
                        "Save a copy or reopen the unused original.",
                    );
                await api(
                    "/themes/" + id + "?expected_sha256=" + original.sha256,
                    "PUT",
                    upload(file),
                );
            } else {
                await api("/themes", "POST", upload(file));
            }
            setDirty(false);
            setPreview(null);
            toast.success(
                action === "replace"
                    ? "Original theme replaced"
                    : "Theme saved to the library",
            );
            router.replace("/admin/config#themes");
        } catch (e) {
            if (action === "replace") throw e;
            setError((e as Error).message);
        } finally {
            setBusy(null);
        }
    }

    let model: ReturnType<typeof readManifest> | undefined;
    try {
        model = readManifest(draft.manifest);
    } catch {
        /* Advanced mode keeps invalid JSON editable. */
    }
    const actions = {
        extension: ".vpt" as const,
        busy,
        run,
        original: original?.filename,
        replaceAllowed,
        replaceDescription:
            "This permanently replaces the file and all its assets in the theme library. Save a copy to keep both versions.",
    };
    const previewButton = !safeTheme && (
        <Button
            className="secondary"
            disabled={!!busy}
            onClick={() => void run("preview")}
        >
            {busy === "preview" ? (
                <LoaderCircle className="spin" />
            ) : preview?.draft ? (
                <X />
            ) : (
                <Eye />
            )}
            {preview?.draft ? "Exit preview" : "Preview"}
        </Button>
    );
    function editFiles(files: Draft["files"]) {
        // When an uploaded file is removed, release its visual references too.
        const { settings } = readDesign(draft.css);
        const patch: Partial<typeof settings> = {};
        for (const key of ["logo", "wallpaper", "font"] as const) {
            const path = settings[key];
            if (
                path?.startsWith("assets/") &&
                !files.some((file) => file.path === path)
            )
                patch[key] = undefined;
        }
        edit(
            Object.keys(patch).length
                ? { files, css: changeDesign(draft.css, patch) }
                : { files },
        );
    }

    return (
        <div className="pe theme-editor" aria-busy={!!busy}>
            <div className="pe-mode">
                <Link className="back-link" href="/admin/config#themes">
                    <ArrowLeft size={15} /> Panel config
                </Link>
                <Toggle
                    label="Advanced mode"
                    value={advanced}
                    disabled={!!busy}
                    set={(value) => {
                        if (preview?.draft) setPreview(null);
                        setError("");
                        setAdvanced(value);
                    }}
                />
            </div>
            <PackageHeader
                {...actions}
                title={advanced ? "Theme editor" : "Theme builder"}
                filename={draft.filename}
                archive={archive}
                dirty={dirty}
                load={load}
                openOnly={!advanced}
            >
                {previewButton}
            </PackageHeader>
            {error && <ErrorNotice message={error} />}
            {original?.in_use && (
                <p className="pe-format-note">
                    This theme is in a preset or available in Preferences. Save
                    a copy to keep the current version in place.
                </p>
            )}
            {preview?.draft && (
                <p className="pe-format-note">
                    Previewing this draft in your tab. Press Escape or edit a
                    field to exit.
                </p>
            )}
            {!advanced ? (
                model ? (
                    <ThemeBuilder
                        key={generation}
                        draft={draft}
                        model={model}
                        edit={edit}
                        busy={!!busy}
                        panelName={data?.panel_name ?? "vPanel"}
                    >
                        <PackageActions {...actions}>
                            {previewButton}
                        </PackageActions>
                    </ThemeBuilder>
                ) : (
                    <div className="pe-section surface-panel">
                        <ErrorNotice message="Check manifest.json in Advanced mode to continue editing visually." />
                        <Button
                            className="secondary"
                            onClick={() => {
                                setSection("manifest.json");
                                setAdvanced(true);
                            }}
                        >
                            Edit manifest.json
                        </Button>
                    </div>
                )
            ) : (
                <div className="pe-layout">
                    <nav aria-label="Theme sections">
                        {sections.map(([key, Icon]) => (
                            <button
                                type="button"
                                key={key}
                                aria-current={
                                    key === section ? "page" : undefined
                                }
                                onClick={() => setSection(key)}
                            >
                                <Icon size={16} />
                                {key}
                                {key === "Assets" && (
                                    <small>{draft.files.length}</small>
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
                        {section === "Package" && (
                            <Details
                                draft={draft}
                                edit={edit}
                                showManifest={() => setSection("manifest.json")}
                            />
                        )}
                        {section === "Colors" && (
                            <Colors
                                css={draft.css}
                                layout={model?.extends ?? "desktop"}
                                change={(css) => edit({ css })}
                            />
                        )}
                        {section === "Assets" && (
                            <Assets files={draft.files} change={editFiles} />
                        )}
                        {(section === "theme.css" ||
                            section === "manifest.json") && (
                            <div className="pe-section">
                                <div className="pe-bar">
                                    <h2>{section}</h2>
                                    <small>
                                        {bytes(
                                            new Blob([
                                                section === "theme.css"
                                                    ? draft.css
                                                    : draft.manifest,
                                            ]).size,
                                        )}{" "}
                                        /{" "}
                                        {section === "theme.css"
                                            ? byteLimit(byteLimits.themeCss)
                                            : byteLimit(
                                                  byteLimits.themeManifest,
                                              )}
                                    </small>
                                </div>
                                {section === "theme.css" && (
                                    <small>
                                        Use [data-vp="instance-card"] or other
                                        panel selectors. Reference uploaded
                                        files with url("assets/name.webp").
                                        External URLs and @import are blocked.
                                    </small>
                                )}
                                <Textarea
                                    aria-label={section}
                                    className="pe-code pe-toml"
                                    spellCheck={false}
                                    autoCorrect="off"
                                    autoCapitalize="off"
                                    value={
                                        section === "theme.css"
                                            ? draft.css
                                            : draft.manifest
                                    }
                                    onChange={(event) =>
                                        edit(
                                            section === "theme.css"
                                                ? { css: event.target.value }
                                                : {
                                                      manifest:
                                                          event.target.value,
                                                  },
                                        )
                                    }
                                />
                            </div>
                        )}
                    </fieldset>
                </div>
            )}
        </div>
    );
}

function Details({
    draft,
    edit,
    showManifest,
}: {
    draft: Draft;
    edit: (changes: Partial<Draft>) => void;
    showManifest: () => void;
}) {
    let model: ReturnType<typeof readManifest>;
    try {
        model = readManifest(draft.manifest);
    } catch (e) {
        return (
            <div className="pe-section">
                <ErrorNotice message={(e as Error).message} />
                <Button className="secondary" onClick={showManifest}>
                    Edit manifest.json
                </Button>
            </div>
        );
    }
    const change = (patch: Partial<typeof model>) =>
        edit({ manifest: writeManifest({ ...model, ...patch }) });
    return (
        <>
            <div className="pe-section">
                <h2>Package</h2>
                <div className="pe-grid">
                    <Text
                        label="Theme name"
                        hint="Pink skies"
                        value={model.name}
                        set={(name) => change({ name })}
                    />
                    <Text
                        label="Filename"
                        hint="pink-skies.vpt"
                        value={draft.filename}
                        set={(filename) => edit({ filename })}
                    />
                </div>
                <div className="pe-grid">
                    <Text
                        label="Author"
                        hint="Name or studio"
                        value={model.author}
                        set={(author) => change({ author })}
                    />
                    <Text
                        label="Version"
                        hint="1.0.0"
                        value={model.version}
                        set={(version) => change({ version })}
                    />
                </div>
            </div>
            <div className="pe-section">
                <Choices
                    label="Base appearance"
                    options={Object.entries(appearances).map(([key, item]) => [
                        key,
                        item.name,
                    ])}
                    value={model.extends}
                    set={(value) => change({ extends: value as Appearance })}
                />
                <small>
                    {appearances[model.extends].description}. Your CSS loads on
                    top of this layout. The sign-in page uses the panel default.
                </small>
                <small>
                    Only preview trusted CSS. Save to the library, then choose
                    the theme in a preset or show it in Preferences.
                </small>
            </div>
        </>
    );
}
