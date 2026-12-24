"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "motion/react";
import { FilePlus2, FolderPlus, Plus, RefreshCw, Upload } from "lucide-react";
import { Permission } from "@/lib/permissions";
import { FilePath, FileTable, type Entry, names } from "./file-table";
import "./files.css";
import { toast } from "sonner";
import { api, apiUrl } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { bytes } from "@/lib/sizes";
import { field, optional } from "@/lib/form-data";
import { FormDialog } from "@/components/forms/form-dialog";
import { Text, Toggle } from "@/components/forms/form-fields";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import type { InstancePanelProps } from "@/features/instances/instance";
import {
    primaryApplication,
    type App,
} from "@/features/instances/applications/application";

const FileEditor = dynamic(() => import("@/components/code-editor"), {
    ssr: false,
    loading: () => <Skeleton />,
});

async function transfer(
    url: string,
    method: string,
    body: BodyInit | undefined,
    progress: (value: string) => void,
) {
    const response = await fetch(apiUrl(url), {
        method,
        body,
        credentials: "include",
        cache: "no-store",
        headers: {
            "X-VPanel-Client": "web",
            ...(method === "POST"
                ? { "Content-Type": "application/json" }
                : {}),
        },
    });
    if (!response.ok)
        throw new Error(
            (await response.json().catch(() => null))?.data?.message ??
                "File operation failed.",
        );
    if (method === "GET") return response;
    if (!response.headers.get("content-type")?.includes("ndjson")) {
        const result = await response.json();
        if (
            method === "PUT"
                ? typeof result.data?.bytes !== "number"
                : result.data?.state !== "complete"
        )
            throw new Error("Missing file operation confirmation.");
        if (
            method === "PUT" &&
            body instanceof Blob &&
            result.data.bytes !== body.size
        )
            throw new Error(
                "vNode reported a different upload size. Check the file before retrying.",
            );
        return;
    }
    const reader = response
        .body!.pipeThrough(new TextDecoderStream())
        .getReader();
    let pending = "",
        complete = false;
    for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (pending + value).split("\n");
        pending = lines.pop()!;
        for (const line of lines) {
            if (!line.trim()) continue;
            const frame = JSON.parse(line);
            if (frame.status >= 400)
                throw new Error(frame.data?.message ?? "Operation failed.");
            complete = frame.status === 200 && frame.data?.state === "complete";
            const p = frame.data?.progress;
            if (p) progress(p.entries + " entries · " + bytes(p.bytes));
        }
    }
    if (!complete || pending.trim())
        throw new Error(
            "No final confirmation. Check the destination before retrying.",
        );
}

export function Files(context: InstancePanelProps) {
    const readApps = context.can(Permission.InstancesAppsView);
    const apps = useApiData<App[]>(
        readApps ? context.base + "/applications" : null,
    );
    if (readApps && apps.loading) return <Skeleton />;
    return (
        <FileBrowser
            key={context.base}
            {...context}
            apps={readApps ? (apps.data ?? []) : []}
        />
    );
}

function FileBrowser({
    base,
    can,
    advanced,
    apps,
}: InstancePanelProps & { apps: App[] }) {
    const [search, setSearch] = useState("");
    const [scope, setScope] = useState(
        () => primaryApplication(apps)?.id ?? "",
    );
    const [dir, setDir] = useState("/");
    const [entry, setEntry] = useState<Entry>();
    const [action, setAction] = useState("");
    const [progress, setProgress] = useState("");
    const [saving, setSaving] = useState(false);
    const [download, setDownload] = useState(false);
    const [error, setError] = useState("");
    const path = base + "/files";
    const query = (target: string, extra: Record<string, string> = {}) =>
        "?" +
        new URLSearchParams({
            path: target,
            ...(scope ? { application_id: scope } : {}),
            ...extra,
        });
    const join = (name: string) => (dir === "/" ? "" : dir) + "/" + name;
    const target = entry ? join(entry.name) : dir;
    const list = useApiData<{ entries: Entry[] }>(path + query(dir));
    const showEditor = action === "edit" || action === "view";
    const text = useApiData<{ text: string }>(
        showEditor ? path + "/text" + query(target) : null,
    );
    const write = can(Permission.InstancesFilesWrite);
    const open = (a: string, file?: Entry) => {
        setProgress("");
        setEntry(file);
        setAction(a);
    };
    const navigate = (to: string) => {
        setDir(to);
        setSearch("");
        setError("");
    };
    async function saveFile(file: Entry) {
        setDownload(true);
        setError("");
        try {
            const response = await transfer(
                path + "/download" + query(join(file.name)),
                "GET",
                undefined,
                setProgress,
            );
            if (!response) throw new Error("Empty response");
            const blob = await response.blob();
            if (blob.size !== Number(response.headers.get("content-length")))
                throw new Error("Incomplete download");
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = file.name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setDownload(false);
        }
    }
    async function submit(data: FormData) {
        setSaving(true);
        try {
            const overwrite = !!data.get("overwrite");
            if (action === "edit") {
                const content = data.get("content");
                if (!text.data || text.error || typeof content !== "string")
                    throw new Error("Wait for the file to load.");
                await api(
                    path + "/text" + query(target, { overwrite: "true" }),
                    "PUT",
                    { text: content },
                );
            } else if (action === "upload") {
                const file = data.get("upload") as File;
                setProgress("Uploading " + bytes(file.size));
                await transfer(
                    path +
                        "/upload" +
                        query(join(file.name), {
                            overwrite: String(overwrite),
                        }),
                    "PUT",
                    file,
                    setProgress,
                );
            } else if (action !== "view") {
                const name = field(data, "name");
                if (
                    !entry &&
                    (!name ||
                        name.includes("/") ||
                        name === "." ||
                        name === "..")
                )
                    throw new Error("Enter a single file or folder name.");
                const body = {
                    action,
                    path: entry ? target : join(name),
                    application_id: scope || undefined,
                    mode: optional(data, "mode"),
                    overwrite,
                    destination: optional(data, "destination"),
                    recursive: !!data.get("recursive"),
                };
                await transfer(path, "POST", JSON.stringify(body), setProgress);
            }
            if (action !== "view") toast.success("Files updated");
        } finally {
            setSaving(false);
            void list.refresh();
        }
    }
    return (
        <section data-vp="file-manager" className="guest-stack file-manager">
            <div className="guest-bar file-tools">
                <div className="guest-tools">
                    {apps.length > 0 && (
                        <NativeSelect
                            aria-label="File scope"
                            value={scope}
                            onChange={(e) => {
                                setScope(e.target.value);
                                navigate("/");
                            }}
                        >
                            <option value="">Guest root</option>
                            {apps.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.config.name} ·{" "}
                                    {a.config.working_directory}
                                </option>
                            ))}
                        </NativeSelect>
                    )}
                    <Input
                        type="search"
                        aria-label="Search this folder"
                        placeholder="Search this folder"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                {write && (
                    <div className="guest-tools">
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                                <Button className="secondary">
                                    <Plus /> New
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                className="menu-content file-new-menu"
                                align="start"
                                sideOffset={6}
                            >
                                <DropdownMenuItem
                                    className="menu-item"
                                    onSelect={() => open("create")}
                                >
                                    <FilePlus2 /> New file
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    className="menu-item"
                                    onSelect={() => open("mkdir")}
                                >
                                    <FolderPlus /> New folder
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <Button onClick={() => open("upload")}>
                            <Upload /> Upload
                        </Button>
                    </div>
                )}
            </div>
            <div className="file-location">
                <FilePath dir={dir} navigate={navigate} />
                <Button
                    aria-label="Refresh files"
                    className="icon-button"
                    disabled={list.loading || list.refreshing}
                    onClick={() => void list.refresh()}
                >
                    <RefreshCw
                        className={list.refreshing ? "spin" : undefined}
                    />
                </Button>
            </div>
            {download && <small role="status">Downloading…</small>}
            {(list.error || error) && (
                <ErrorNotice message={list.error || error} />
            )}
            {list.loading && <Skeleton />}
            {!list.error && list.data && (
                <FileTable
                    entries={list.data.entries}
                    search={search}
                    write={write}
                    advanced={advanced}
                    navigate={(name) => navigate(join(name))}
                    open={open}
                    download={(file) => void saveFile(file)}
                />
            )}
            <AnimatePresence>
                {action && (
                    <FormDialog
                        title={names[action]}
                        icon={
                            action === "mkdir"
                                ? FolderPlus
                                : action === "create"
                                  ? FilePlus2
                                  : undefined
                        }
                        disabled={
                            action === "edit" && (!text.data || !!text.error)
                        }
                        action={
                            action === "edit"
                                ? "Save changes"
                                : action === "view"
                                  ? "Done"
                                  : names[action]
                        }
                        confirmation={
                            action === "delete" ? entry?.name : undefined
                        }
                        onClose={() => setAction("")}
                        submit={submit}
                    >
                        {showEditor ? (
                            <div className="file-editor" inert={saving}>
                                {text.error ? (
                                    <ErrorNotice message={text.error} />
                                ) : text.data ? (
                                    <FileEditor
                                        path={target}
                                        value={text.data.text}
                                        readOnly={action === "view"}
                                    />
                                ) : (
                                    <Skeleton />
                                )}
                            </div>
                        ) : (
                            <code>{target}</code>
                        )}
                        {action === "upload" && (
                            <Input type="file" name="upload" required />
                        )}
                        {["create", "mkdir"].includes(action) && (
                            <Text
                                name="name"
                                label="Name"
                                placeholder={
                                    action === "mkdir"
                                        ? "backups"
                                        : "config.json"
                                }
                                required
                            />
                        )}
                        {["move", "copy", "compress", "extract"].includes(
                            action,
                        ) && (
                            <Text
                                name="destination"
                                label="Full destination path"
                                value={
                                    action === "compress"
                                        ? target + ".tar.gz"
                                        : action === "extract"
                                          ? target.replace(/\.tar\.gz$/, "")
                                          : target
                                }
                                required
                            />
                        )}
                        {action === "chmod" && (
                            <Text
                                name="mode"
                                label="Octal mode"
                                value={entry?.mode}
                                required
                            />
                        )}
                        {action === "delete" && entry?.type === "directory" && (
                            <Toggle
                                name="recursive"
                                label="Delete all contents"
                            />
                        )}
                        {["upload", "move", "compress", "copy"].includes(
                            action,
                        ) && (
                            <Toggle
                                name="overwrite"
                                label="Overwrite existing file"
                            />
                        )}
                        {saving && progress && (
                            <small role="status">{progress}</small>
                        )}
                    </FormDialog>
                )}
            </AnimatePresence>
        </section>
    );
}
