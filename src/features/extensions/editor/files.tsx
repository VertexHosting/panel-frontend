import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "motion/react";
import {
    Download,
    FileCode2,
    FilePlus2,
    Image as ImageIcon,
    Pencil,
    Trash2,
    Upload,
} from "lucide-react";
import { bytes } from "@/lib/sizes";
import { download } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Confirm } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import {
    checkPath,
    formats,
    maxBytes,
    readData,
    rename,
    textFile,
    type Draft,
    type Entry,
} from "./package";
import "@/features/instances/files/files.css";

const CodeMirror = dynamic(() => import("@/components/code-editor"), {
    ssr: false,
    loading: () => <small>Opening editor…</small>,
});

export function Source({
    path,
    value,
    edit,
    validate,
}: {
    path: string;
    value: string;
    edit: (value: string) => void;
    validate: () => void;
}) {
    return (
        <div className="file-editor">
            <CodeMirror
                path={path}
                readOnly={false}
                value={value}
                onEdit={edit}
                onSave={validate}
            />
        </div>
    );
}

function Binary({ path, data }: { path: string; data: Blob }) {
    const [url, setUrl] = useState("");
    useEffect(() => {
        if (!/\.(png|webp|jpg)$/.test(path)) return;
        const src = URL.createObjectURL(data);
        setUrl(src);
        return () => URL.revokeObjectURL(src);
    }, [path, data]);
    return (
        <div className="vpx-binary">
            {url && (
                <div
                    role="img"
                    aria-label={path}
                    style={{ backgroundImage: "url(" + url + ")" }}
                />
            )}
            <strong>{path}</strong>
            <small>{bytes(data.size)} · Binary file</small>
        </div>
    );
}

type Operation = "New file" | "Rename" | "Upload files" | "Replace" | "Remove";
type Props = {
    draft: Draft;
    edit: (draft: Draft) => void;
    selected: string;
    select: (path: string) => void;
    validate: () => void;
};

// Keep byte counts for unchanged files when another tab is being edited.
const sizes = new WeakMap<Entry, number>();
function size(f: Entry) {
    if (typeof f.data !== "string") return f.data.size;
    const cached = sizes.get(f);
    if (cached !== undefined) return cached;
    const bytes = new Blob([f.data]).size;
    sizes.set(f, bytes);
    return bytes;
}

export function Files({ draft, edit, selected, select, validate }: Props) {
    const { files } = draft;
    const file = files.find((f) => f.path === selected) ?? files[0];
    const [action, show] = useState<Operation>();
    const [revision, bump] = useState(0);
    function replace(next: Entry) {
        edit({ ...draft, files: files.map((f) => (f === file ? next : f)) });
    }
    async function submit(form: FormData) {
        const path = String(form.get("path") ?? "").trim();
        if (action === "New file" || action === "Rename") {
            checkPath(path, files);
            if (action === "Rename") {
                if (path.split(".").pop() !== file.path.split(".").pop())
                    throw new Error("Keep the original file extension.");
                edit(rename(draft, file.path, path));
            } else {
                if (!textFile.test(path))
                    throw new Error("Use Upload files for images or fonts.");
                if (files.length >= 511)
                    throw new Error("Use up to 511 files in dist/.");
                edit({ ...draft, files: [...files, { path, data: "" }] });
            }
            select(path);
            return;
        }
        const uploads = form
            .getAll("uploads")
            .filter((f): f is File => f instanceof File && !!f.name);
        if (!uploads.length) throw new Error("Choose a file first.");
        const replacing = action === "Replace";
        const next = replacing
            ? files.filter((f) => f !== file)
            : files.slice();
        if (next.length + uploads.length > 511)
            throw new Error("Use up to 511 files in dist/.");
        if (
            next.reduce((n, f) => n + size(f), 0) +
                uploads.reduce((n, f) => n + f.size, 0) >
            maxBytes
        )
            throw new Error("The files exceed 10 MB.");
        const prefix = path ? path.replace(/\/+$/, "") + "/" : "";
        for (const input of uploads) {
            const dest = replacing ? file.path : prefix + input.name;
            if (
                replacing &&
                input.name.split(".").pop() !== file.path.split(".").pop()
            )
                throw new Error("Choose a file with the original extension.");
            checkPath(dest, next);
            next.push(
                readData(dest, new Uint8Array(await input.arrayBuffer())),
            );
        }
        if (replacing) {
            replace(next[next.length - 1]);
            bump((n) => n + 1);
        } else {
            edit({ ...draft, files: next });
            select(next[files.length].path);
        }
    }

    return (
        <>
            <div className="pe-section vpx-files">
                <div className="pe-bar">
                    <h2>Files in dist/</h2>
                    <div className="pe-actions">
                        <Button
                            className="secondary"
                            onClick={() => show("New file")}
                        >
                            <FilePlus2 /> New file
                        </Button>
                        <Button
                            className="secondary"
                            onClick={() => show("Upload files")}
                        >
                            <Upload /> Upload files
                        </Button>
                    </div>
                </div>
                {files.length > 0 && (
                    <div className="pe-file-list" aria-label="Package files">
                        {files.map((f) => (
                            <button
                                key={f.path}
                                type="button"
                                aria-pressed={f === file}
                                onClick={() => select(f.path)}
                            >
                                {typeof f.data === "string" ? (
                                    <FileCode2 size={16} />
                                ) : (
                                    <ImageIcon size={16} />
                                )}
                                <span>{f.path}</span>
                                <small>{bytes(size(f))}</small>
                            </button>
                        ))}
                    </div>
                )}
                {file && (
                    <>
                        <div className="pe-bar vpx-file-bar">
                            <code>{"dist/" + file.path}</code>
                            <div className="pe-actions vpx-file-tools">
                                <Button
                                    className="icon-button"
                                    aria-label="Rename file"
                                    title="Rename file"
                                    onClick={() => show("Rename")}
                                >
                                    <Pencil />
                                </Button>
                                <Button
                                    className="icon-button"
                                    aria-label="Replace file"
                                    title="Replace file"
                                    onClick={() => show("Replace")}
                                >
                                    <Upload />
                                </Button>
                                <Button
                                    className="icon-button"
                                    aria-label="Download file"
                                    title="Download file"
                                    onClick={() =>
                                        download(
                                            new Blob([file.data]),
                                            file.path.split("/").pop()!,
                                        )
                                    }
                                >
                                    <Download />
                                </Button>
                                <Button
                                    className="icon-button"
                                    aria-label="Remove file"
                                    title="Remove file"
                                    onClick={() => show("Remove")}
                                >
                                    <Trash2 />
                                </Button>
                            </div>
                        </div>
                        {typeof file.data === "string" ? (
                            <Source
                                key={file.path + ":" + revision}
                                path={"dist/" + file.path}
                                value={file.data}
                                edit={(data) => replace({ ...file, data })}
                                validate={validate}
                            />
                        ) : (
                            <Binary
                                key={file.path + ":" + revision}
                                path={file.path}
                                data={file.data}
                            />
                        )}
                    </>
                )}
                <small>
                    Keep scripts and styles in separate files. Use{" "}
                    <code>vpanel.js</code> for the panel handshake. Maximum
                    package size is 10 MB.
                </small>
            </div>
            <AnimatePresence>
                {action === "Remove" && file && (
                    <Confirm
                        key="remove"
                        title={"Remove " + file.path + "?"}
                        description="This removes the file from your draft. Update any pages, cards or imports that use it."
                        action="Remove file"
                        onClose={() => show(undefined)}
                        onConfirm={() => {
                            const next = files.filter((f) => f !== file);
                            select(next[0]?.path ?? "");
                            edit({ ...draft, files: next });
                        }}
                    />
                )}
                {action && action !== "Remove" && (
                    <FormDialog
                        key={action}
                        title={
                            action === "Replace"
                                ? "Replace " + file.path + "?"
                                : action
                        }
                        description={
                            action === "Rename"
                                ? "Page and card entries update automatically. Update references inside your code yourself."
                                : action === "Replace"
                                  ? "This overwrites the selected file in your draft."
                                  : action === "New file"
                                    ? "Enter a path relative to dist/ for HTML, CSS, JS, MJS, SVG or JSON."
                                    : "Add HTML, CSS, JS, MJS, JSON, PNG, JPG, WebP, SVG or WOFF2 files."
                        }
                        action={action}
                        onClose={() => show(undefined)}
                        submit={submit}
                    >
                        {action !== "Replace" && (
                            <Label>
                                {action === "Upload files"
                                    ? "Folder in dist/ (optional)"
                                    : "Path in dist/"}
                                <Input
                                    name="path"
                                    maxLength={507}
                                    autoComplete="off"
                                    spellCheck={false}
                                    required={action !== "Upload files"}
                                    defaultValue={
                                        action === "Rename" ? file.path : ""
                                    }
                                    placeholder={
                                        action === "Upload files"
                                            ? "assets"
                                            : "pages/settings.html"
                                    }
                                />
                            </Label>
                        )}
                        {(action === "Upload files" ||
                            action === "Replace") && (
                            <Label>
                                Choose files
                                <Input
                                    type="file"
                                    name="uploads"
                                    required
                                    multiple={action === "Upload files"}
                                    accept={
                                        action === "Replace"
                                            ? "." + file.path.split(".").pop()
                                            : formats
                                    }
                                />
                            </Label>
                        )}
                    </FormDialog>
                )}
            </AnimatePresence>
        </>
    );
}
