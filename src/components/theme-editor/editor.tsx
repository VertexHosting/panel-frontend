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
import { api } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import { bytes, byteLimit, byteLimits } from "@/lib/sizes";
import {
    appearances,
    usePanelConfig,
    type Appearance,
} from "@/lib/panel-config";
import { ErrorNotice } from "../common";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { PackageHeader } from "../package-editor/header";
import { Choices, Text } from "../package-editor/fields";
import { download } from "../package-editor/package";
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
import "../package-editor/editor.css";
import "./editor.css";

const sections = [
    ["Package", Package],
    ["Colors", Palette],
    ["Assets", FolderOpen],
    ["theme.css", FileCode2],
    ["manifest.json", Braces],
] as const;
type Section = (typeof sections)[number][0];
type Action = "validate" | "save" | "replace" | "download" | "preview";

export function ThemeEditor({
    id,
    source,
}: {
    id?: string;
    source: Opened | null;
}) {
    const { user, access } = useAuth();
    const { data, preview, setPreview, safeTheme } = usePanelConfig();
    const path = usePathname();
    const router = useRouter();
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
        !!id && !!original?.sha256 && !original.in_use && allowed(access, 173);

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

    return (
        <div className="pe theme-editor" aria-busy={!!busy}>
            <Link className="back-link" href="/admin/config#themes">
                <ArrowLeft size={15} /> Panel config
            </Link>
            <PackageHeader
                title="Theme editor"
                extension=".vpt"
                filename={draft.filename}
                archive={archive}
                dirty={dirty}
                busy={busy}
                load={load}
                run={run}
                original={original?.filename}
                replaceAllowed={replaceAllowed}
                replaceDescription="This permanently replaces the file and all its assets in the theme library. Save a copy to keep both versions."
            >
                {!safeTheme && (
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
                )}
            </PackageHeader>
            {error && <ErrorNotice message={error} />}
            {original?.in_use && (
                <p className="pe-format-note">
                    A preset uses this theme. Save a copy to keep the current
                    version in place.
                </p>
            )}
            {preview?.draft && (
                <p className="pe-format-note">
                    Previewing this draft in your tab. Press Escape or edit a
                    field to exit.
                </p>
            )}
            <div className="pe-layout">
                <nav aria-label="Theme sections">
                    {sections.map(([key, Icon]) => (
                        <button
                            type="button"
                            key={key}
                            aria-current={key === section ? "page" : undefined}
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
                            change={(css) => edit({ css })}
                        />
                    )}
                    {section === "Assets" && (
                        <Assets
                            files={draft.files}
                            change={(files) => edit({ files })}
                        />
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
                                        : byteLimit(byteLimits.themeManifest)}
                                </small>
                            </div>
                            {section === "theme.css" && (
                                <small>
                                    Use [data-vp="instance-card"] or other panel
                                    selectors. Reference uploaded files with
                                    url("assets/name.webp"). External URLs and
                                    @import are blocked.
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
                                            : { manifest: event.target.value },
                                    )
                                }
                            />
                        </div>
                    )}
                </fieldset>
            </div>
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
                    top of this layout, including on the sign-in page.
                </small>
                <small>
                    Only preview trusted CSS. Saving adds a library file. Choose
                    a theme in a preset to publish it.
                </small>
            </div>
        </>
    );
}
