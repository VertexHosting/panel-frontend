"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { PackageHeader } from "./header";
import {
    ArrowLeft,
    Box,
    Braces,
    Cable,
    FileCode2,
    FolderOpen,
    Package,
    SquareTerminal,
    SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import { bytes, byteLimit, byteLimits } from "@/lib/sizes";
import { ErrorNotice } from "../common";
import type { SavedBlueprint } from "../blueprint-library";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { General, Ports } from "./settings";
import { Applications } from "./applications";
import { Variables } from "./variables";
import { MenuBuilder } from "./menus";
import "../instances/instances.css";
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
    ["Applications", Box],
    ["Installation", SquareTerminal],
    ["Variables", Braces],
    ["Ports", Cable],
    ["Menus", SlidersHorizontal],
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
            "applications",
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
        Menus: model?.menus?.length ?? 0,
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
            <PackageHeader
                title="Package editor"
                extension=".vbp"
                filename={draft.filename}
                archive={archive}
                dirty={dirty}
                busy={busy}
                load={load}
                run={run}
                original={original?.filename}
                replaceAllowed={!!replaceAllowed}
                replaceDescription={
                    "This overwrites " +
                    original?.filename +
                    " in the library. Future installations will use the new contents. Existing instances stay unchanged."
                }
            />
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
                                    {bytes(new Blob([draft.manifest]).size)} /{" "}
                                    {byteLimit(byteLimits.blueprintManifest)}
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
                            {section === "Applications" && (
                                <Applications {...props} />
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
                            {section === "Menus" && (
                                <MenuBuilder
                                    model={props.model}
                                    files={draft.files}
                                    commit={commit}
                                    installation={
                                        props.model.installation ??
                                        disabledSections.installation
                                    }
                                />
                            )}
                        </>
                    )}
                </fieldset>
            </div>
        </div>
    );
}
