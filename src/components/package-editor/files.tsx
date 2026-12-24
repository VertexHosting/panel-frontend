import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    Download,
    FilePlus2,
    FileText,
    Pencil,
    Trash2,
    Upload,
} from "lucide-react";
import { toast } from "sonner";
import { bytes, byteLimit, MIB } from "@/lib/sizes";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { Confirm } from "../common";
import { Form } from "../instances/forms";
import { Label } from "../ui/label";
import {
    checkFiles,
    download,
    freeScriptPath,
    menuScripts,
    type Entry,
    type Manifest,
} from "./package";
import {
    Choices,
    Environment,
    Integer,
    Text,
    Toggle,
    type FormProps,
} from "./fields";

export type FilesProps = {
    files: Entry[];
    commit: (files: Entry[], patch?: Partial<Manifest>) => void;
};

function TextFile({
    entry,
    save,
}: {
    entry: Entry;
    save: (blob: Blob) => void;
}) {
    const [text, setText] = useState<string | null>();
    const latest = useRef<Blob | null>(null);
    useEffect(() => {
        if (latest.current === entry.data) return;
        let active = true;
        setText(undefined);
        if (entry.data.size > MIB) {
            setText(null);
            return;
        }
        void entry.data
            .arrayBuffer()
            .then((buffer) => {
                const value = new TextDecoder("utf-8", {
                    fatal: true,
                    ignoreBOM: true,
                }).decode(buffer);
                if (active) setText(value.includes("\0") ? null : value);
            })
            .catch(() => {
                if (active) setText(null);
            });
        return () => {
            active = false;
        };
    }, [entry.data]);
    if (text === undefined) return <small>Reading file…</small>;
    if (text === null)
        return (
            <p className="muted">
                Binary files and text over {byteLimit(MIB)} are preserved in the
                package. Download or replace this file from Files.
            </p>
        );
    return (
        <Textarea
            className="pe-code"
            aria-label={entry.path}
            value={text}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(event) => {
                const value = event.target.value;
                const blob = new Blob([value]);
                latest.current = blob;
                setText(value);
                save(blob);
            }}
        />
    );
}

function assign(files: Entry[], path: string, data: Blob) {
    return files.map((entry) => (entry.path === path ? { path, data } : entry));
}

export function Installer({
    model,
    change,
    disabledSections,
    files,
    commit,
}: FormProps & FilesProps) {
    const install = model.installation;
    const script = files.find((file) => file.path === install?.script);
    const menuPaths = new Set(menuScripts(model));
    const scripts = files.filter(
        (file) => file.path.startsWith("Scripts/") && !menuPaths.has(file.path),
    );
    const assets = install?.assets ?? [];
    const paths = new Set(files.map((file) => file.path));
    const assetOptions = Array.from(new Set([...paths, ...assets])).filter(
        (path) => !menuPaths.has(path) || assets.includes(path),
    );
    function set(patch: Partial<NonNullable<Manifest["installation"]>>) {
        if (install) change({ installation: { ...install, ...patch } });
    }
    function enable(on: boolean) {
        if (!on) return change({ installation: undefined });
        if (disabledSections.installation)
            return change({ installation: disabledSections.installation });
        const path =
            scripts[0]?.path ?? freeScriptPath(files, "Scripts/install");
        const next = scripts.length
            ? files
            : [...files, { path, data: new Blob(["#!/bin/sh\nset -eu\n\n"]) }];
        commit(next, {
            installation: { script: path, shell: "/bin/sh", timeout: 600n },
        });
    }
    return (
        <>
            <div className="pe-section">
                <Toggle
                    label="Run an installation script"
                    value={!!install}
                    set={enable}
                />
                <p className="muted">
                    The installer runs as root inside the guest during setup.
                    Editing and checking this package never runs the script.
                </p>
                {install && (
                    <>
                        <Choices
                            label="Script"
                            value={script?.path ?? ""}
                            options={[
                                ...(script
                                    ? []
                                    : [["", "Choose a file under Scripts/"]]),
                                ...scripts.map((file) => [
                                    file.path,
                                    file.path,
                                ]),
                            ]}
                            set={(path) =>
                                set({
                                    script: path,
                                    assets: assets.filter(
                                        (asset) => asset !== path,
                                    ),
                                })
                            }
                        />
                        <div className="pe-grid">
                            <Text
                                label="Shell"
                                value={install.shell}
                                hint="/bin/sh"
                                set={(v) => set({ shell: v || undefined })}
                            />
                            <Integer
                                label="Timeout · seconds"
                                value={install.timeout}
                                hint="600"
                                set={(timeout) => set({ timeout })}
                            />
                        </div>
                        {script ? (
                            <TextFile
                                key={script.path}
                                entry={script}
                                save={(data) =>
                                    commit(assign(files, script.path, data))
                                }
                            />
                        ) : (
                            <small>
                                Add a script under Scripts/ in Files, then
                                select it here.
                            </small>
                        )}
                    </>
                )}
            </div>
            {install && (
                <>
                    <section className="pe-section">
                        <h3>Installation assets</h3>
                        <small>
                            Add files in Files, then choose which ones to
                            deliver to the installer.
                        </small>
                        {assetOptions
                            .filter(
                                (path) =>
                                    path !== script?.path ||
                                    assets.includes(path),
                            )
                            .map((path) => (
                                <Toggle
                                    key={path}
                                    label={
                                        paths.has(path)
                                            ? path
                                            : path + " (missing)"
                                    }
                                    value={assets.includes(path)}
                                    set={(on) =>
                                        set({
                                            assets: on
                                                ? [...assets, path]
                                                : assets.filter(
                                                      (item) => item !== path,
                                                  ),
                                        })
                                    }
                                />
                            ))}
                    </section>
                    <Environment
                        values={install.environment}
                        set={(environment) => set({ environment })}
                    />
                </>
            )}
        </>
    );
}

export function PackageFiles({
    files,
    commit,
    model,
}: FilesProps & { model?: Manifest }) {
    const [selection, select] = useState(files[0]?.path ?? "");
    const [action, setAction] = useState<
        "new" | "upload" | "rename" | "delete" | "replace" | null
    >(null);
    const current = files.find((file) => file.path === selection) ?? files[0];
    const linked = !!current && menuScripts(model).includes(current.path);
    const [pending, setPending] = useState<File>();
    const [path, setPath] = useState("");
    const close = () => {
        setAction(null);
        setPending(undefined);
        setPath("");
    };

    function apply(next: Entry[], replaced?: string) {
        checkFiles(next);
        if (!replaced || !current || !model) return commit(next);
        if (linked && !replaced.startsWith("Scripts/"))
            throw new Error("Menu scripts must stay under Scripts/.");
        const rename = (v?: string) => (v === current.path ? replaced : v);
        const info = model.blueprint;
        const installation = model.installation;
        if (
            ![
                ...menuScripts(model),
                info.icon,
                info.readme,
                installation?.script,
                ...(installation?.assets ?? []),
            ].includes(current.path)
        )
            return commit(next);
        commit(next, {
            menus: model.menus?.map((menu) => ({
                ...menu,
                items: menu.items?.map((item) => ({
                    ...item,
                    script: rename(item.script),
                })),
            })),
            blueprint: {
                ...info,
                icon: rename(info.icon),
                readme: rename(info.readme),
            },
            installation: installation && {
                ...installation,
                script: rename(installation.script)!,
                assets: installation.assets?.map((x) => rename(x)!),
            },
        });
    }

    return (
        <div className="pe-section">
            <div className="pe-bar">
                <h2>Files</h2>
                <div className="pe-actions">
                    <Button
                        className="secondary"
                        onClick={() => setAction("new")}
                    >
                        <FilePlus2 />
                        New file
                    </Button>
                    <Button
                        className="secondary"
                        onClick={() => setAction("upload")}
                    >
                        <Upload />
                        Add file
                    </Button>
                </div>
            </div>
            <small>
                Use Scripts/ for installer and menu scripts and Resources/ for
                icons or documentation. Select assets under Installation to
                include them in setup.
            </small>
            {!!files.length && (
                <div className="pe-file-list">
                    {files.map((file) => (
                        <button
                            type="button"
                            aria-pressed={file === current}
                            key={file.path}
                            onClick={() => select(file.path)}
                        >
                            <FileText size={15} />
                            <span>{file.path}</span>
                            <small>{bytes(file.data.size)}</small>
                        </button>
                    ))}
                </div>
            )}
            {current && (
                <>
                    <div className="pe-bar">
                        <strong>{current.path}</strong>
                        <div className="pe-actions">
                            <Button
                                size="sm"
                                className="secondary"
                                onClick={() => {
                                    setPath(current.path);
                                    setAction("rename");
                                }}
                            >
                                <Pencil />
                                Rename
                            </Button>
                            <Button
                                size="sm"
                                className="secondary"
                                onClick={() => setAction("replace")}
                            >
                                Replace file
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                title="Download file"
                                aria-label="Download file"
                                onClick={() =>
                                    download(
                                        current.data,
                                        current.path.split("/").pop()!,
                                    )
                                }
                            >
                                <Download />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                title={
                                    linked
                                        ? "Unlink this script in Menus first"
                                        : "Remove file"
                                }
                                disabled={linked}
                                aria-label="Remove file"
                                onClick={() => setAction("delete")}
                            >
                                <Trash2 />
                            </Button>
                        </div>
                    </div>
                    {linked && (
                        <small>
                            Used by menu items. Editing this file updates all
                            linked items. Unlink it in Menus before removing it.
                        </small>
                    )}
                    <TextFile
                        key={current.path}
                        entry={current}
                        save={(data) =>
                            commit(assign(files, current.path, data))
                        }
                    />
                </>
            )}
            <AnimatePresence>
                {action && action !== "delete" && (
                    <Form
                        key={action}
                        title={
                            action === "new"
                                ? "New text file"
                                : action === "rename"
                                  ? "Rename file"
                                  : action === "replace"
                                    ? "Replace file"
                                    : "Add file"
                        }
                        action={
                            action === "rename"
                                ? "Rename"
                                : action === "replace"
                                  ? "Replace"
                                  : "Add file"
                        }
                        onClose={close}
                        submit={async () => {
                            const target =
                                action === "replace"
                                    ? current.path
                                    : path.trim();
                            if (!target)
                                throw new Error("Enter a path for the file.");
                            if (action === "rename")
                                apply(
                                    files.map((file) =>
                                        file === current
                                            ? { ...file, path: target }
                                            : file,
                                    ),
                                    target,
                                );
                            else if (action === "replace" && pending)
                                apply(assign(files, target, pending));
                            else
                                apply([
                                    ...files,
                                    {
                                        path: target,
                                        data: pending ?? new Blob([]),
                                    },
                                ]);
                            select(target);
                        }}
                    >
                        {(action === "upload" || action === "replace") && (
                            <Label>
                                File
                                <Input
                                    type="file"
                                    required
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        setPending(file);
                                        if (file && action === "upload")
                                            setPath("Resources/" + file.name);
                                    }}
                                />
                            </Label>
                        )}
                        {action !== "replace" && (
                            <Text
                                label="Path inside package"
                                hint="Resources/config.json"
                                value={path}
                                set={setPath}
                            />
                        )}
                        {action === "replace" && (
                            <p className="muted">
                                This changes {current.path} in your draft.
                            </p>
                        )}
                    </Form>
                )}
                {action === "delete" && current && (
                    <Confirm
                        key="delete"
                        title="Remove file?"
                        description={
                            "This removes " +
                            current.path +
                            " from your draft. Update any references in the manifest."
                        }
                        action="Remove"
                        onClose={close}
                        onConfirm={() => {
                            commit(files.filter((item) => item !== current));
                            select("");
                            toast.success("File removed from draft");
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
