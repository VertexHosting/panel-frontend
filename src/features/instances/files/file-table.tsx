"use client";

import { useMemo, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    ChevronRight,
    Copy,
    Download,
    Ellipsis,
    File,
    FileArchive,
    FileCode2,
    FilePenLine,
    FileText,
    Folder,
    FolderOpen,
    KeyRound,
    Link2,
    PackageOpen,
    Pencil,
    Trash2,
} from "lucide-react";
import { bytes } from "@/lib/sizes";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export type Entry = {
    name: string;
    type: string;
    size_bytes: number;
    mode: string;
    uid: number;
    gid: number;
    modified_at: number;
};

export const names: Record<string, string> = {
    upload: "Upload",
    create: "New file",
    mkdir: "New folder",
    move: "Move or rename",
    copy: "Copy",
    delete: "Delete",
    chmod: "Permissions",
    compress: "Compress",
    extract: "Extract",
    edit: "Edit text",
    view: "View text",
    download: "Download",
};

const icons = {
    move: Pencil,
    copy: Copy,
    delete: Trash2,
    chmod: KeyRound,
    compress: FileArchive,
    extract: PackageOpen,
    edit: FilePenLine,
    view: FileText,
    download: Download,
};

type Action = keyof typeof icons;
type Sort = "name" | "size_bytes" | "modified_at";
const columns = [
    ["name", "Name"],
    ["size_bytes", "Size"],
    ["modified_at", "Modified"],
] as const;
const collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
});
const timestamp = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
});

function entryIcon(file: Entry) {
    if (file.type === "directory") return Folder;
    if (file.type === "symlink") return Link2;
    if (/\.(zip|gz|bz2|xz|tar|jar|vbp|7z)$/i.test(file.name))
        return FileArchive;
    if (
        /\.(sh|ts|js|rs|go|json|yaml|yml|toml|py|xml|html|css)$/i.test(
            file.name,
        )
    )
        return FileCode2;
    if (/\.(md|txt|log|properties|conf|cfg|ini)$/i.test(file.name))
        return FileText;
    return File;
}

function actionsFor(file: Entry, write: boolean, advanced: boolean) {
    const regular = file.type === "file";
    const actions: Action[] = [];
    if (regular) actions.push(write ? "edit" : "view", "download");
    if (write) {
        if (regular || file.type === "directory") {
            actions.push("move", "copy");
            if (advanced) {
                actions.push("chmod", "compress");
                if (regular) actions.push("extract");
            }
        }
        actions.push("delete");
    }
    return actions;
}

export function FilePath({
    dir,
    navigate,
}: {
    dir: string;
    navigate: (path: string) => void;
}) {
    const folders = dir.split("/").filter(Boolean);
    return (
        <nav className="file-path" aria-label="Current directory">
            <button
                type="button"
                onClick={() => navigate("/")}
                disabled={!folders.length}
            >
                <FolderOpen size={16} /> Root
            </button>
            {folders.map((name, index) => {
                const path = "/" + folders.slice(0, index + 1).join("/");
                return (
                    <span key={path}>
                        <ChevronRight size={13} />
                        <button
                            type="button"
                            title={name}
                            disabled={path === dir}
                            onClick={() => navigate(path)}
                        >
                            {name}
                        </button>
                    </span>
                );
            })}
        </nav>
    );
}

export function FileTable({
    entries,
    search,
    write,
    advanced,
    navigate,
    open,
    download,
}: {
    entries: Entry[];
    search: string;
    write: boolean;
    advanced: boolean;
    navigate: (name: string) => void;
    open: (action: string, entry: Entry) => void;
    download: (entry: Entry) => void;
}) {
    const [order, sort] = useState<{ by: Sort; descending: boolean }>({
        by: "name",
        descending: false,
    });
    const files = useMemo(() => {
        const query = search.trim().toLowerCase();
        return entries
            .filter((f) => f.name.toLowerCase().includes(query))
            .sort((a, b) => {
                const directory =
                    Number(b.type === "directory") -
                    Number(a.type === "directory");
                if (directory) return directory;
                const diff =
                    order.by === "name" ? 0 : a[order.by] - b[order.by];
                return (
                    (diff || collator.compare(a.name, b.name)) *
                    (order.descending ? -1 : 1)
                );
            });
    }, [entries, search, order]);
    if (!files.length)
        return (
            <p className="files-empty">
                {entries.length
                    ? "No files match your search."
                    : "This folder is empty."}
            </p>
        );
    const OrderIcon = order.descending ? ArrowDown : ArrowUp;
    return (
        <div className="file-browser">
            <table>
                <thead>
                    <tr>
                        {columns.map(([key, title]) => (
                            <th
                                scope="col"
                                key={key}
                                className={"file-" + key}
                                aria-sort={
                                    order.by === key
                                        ? order.descending
                                            ? "descending"
                                            : "ascending"
                                        : undefined
                                }
                            >
                                <button
                                    type="button"
                                    onClick={() =>
                                        sort({
                                            by: key,
                                            descending:
                                                order.by === key
                                                    ? !order.descending
                                                    : key !== "name",
                                        })
                                    }
                                >
                                    {title}{" "}
                                    {order.by === key && (
                                        <OrderIcon size={13} />
                                    )}
                                </button>
                            </th>
                        ))}
                        {advanced && (
                            <th className="file-mode" scope="col">
                                Mode · UID:GID
                            </th>
                        )}
                        <th className="file-actions" scope="col">
                            <span className="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {files.map((file) => {
                        const folder = file.type === "directory";
                        const regular = file.type === "file";
                        const Icon = entryIcon(file);
                        const actions = actionsFor(file, write, advanced);
                        const time = new Date(file.modified_at * 1000);
                        const modified = Number.isFinite(time.getTime())
                            ? timestamp.format(time)
                            : "—";
                        const size = regular
                            ? bytes(file.size_bytes)
                            : folder
                              ? "—"
                              : file.type;
                        return (
                            <tr key={file.name}>
                                <td className="file-name">
                                    <button
                                        type="button"
                                        disabled={!folder && !regular}
                                        title={file.name}
                                        onClick={() =>
                                            folder
                                                ? navigate(file.name)
                                                : open(
                                                      write ? "edit" : "view",
                                                      file,
                                                  )
                                        }
                                    >
                                        <Icon
                                            size={18}
                                            className={
                                                folder ? "file-folder" : ""
                                            }
                                        />
                                        <span>
                                            <b>{file.name}</b>
                                            <small>
                                                {regular && size + " · "}
                                                {modified}
                                            </small>
                                            {advanced && (
                                                <small className="file-mobile-mode">
                                                    {file.mode} · {file.uid}:
                                                    {file.gid}
                                                </small>
                                            )}
                                        </span>
                                    </button>
                                </td>
                                <td className="file-size_bytes">{size}</td>
                                <td className="file-modified_at">{modified}</td>
                                {advanced && (
                                    <td className="file-mode">
                                        {file.mode} · {file.uid}:{file.gid}
                                    </td>
                                )}
                                <td className="file-actions">
                                    {!!actions.length && (
                                        <DropdownMenu modal={false}>
                                            <DropdownMenuTrigger asChild>
                                                <Button
                                                    type="button"
                                                    className="icon-button"
                                                    aria-label={
                                                        "Actions for " +
                                                        file.name
                                                    }
                                                >
                                                    <Ellipsis size={18} />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent
                                                className="menu-content"
                                                align="end"
                                                sideOffset={5}
                                            >
                                                {actions
                                                    .filter(
                                                        (a) => a !== "delete",
                                                    )
                                                    .map((action) => {
                                                        const ActionIcon =
                                                            icons[action];
                                                        return (
                                                            <DropdownMenuItem
                                                                key={action}
                                                                className="menu-item"
                                                                onSelect={() =>
                                                                    action ===
                                                                    "download"
                                                                        ? download(
                                                                              file,
                                                                          )
                                                                        : open(
                                                                              action,
                                                                              file,
                                                                          )
                                                                }
                                                            >
                                                                <ActionIcon
                                                                    size={15}
                                                                />
                                                                {names[action]}
                                                            </DropdownMenuItem>
                                                        );
                                                    })}
                                                {write && (
                                                    <>
                                                        {actions.length > 1 && (
                                                            <DropdownMenuSeparator className="menu-separator" />
                                                        )}
                                                        <DropdownMenuItem
                                                            className="menu-item file-delete"
                                                            onSelect={() =>
                                                                open(
                                                                    "delete",
                                                                    file,
                                                                )
                                                            }
                                                        >
                                                            <Trash2 size={15} />{" "}
                                                            Delete
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    )}
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
