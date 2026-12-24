import {
    Archive,
    Cloud,
    Download,
    Ellipsis,
    FolderClock,
    HardDrive,
    LoaderCircle,
    Pencil,
    Trash2,
} from "lucide-react";
import { Permission } from "@/lib/permissions";
import { formatDate } from "@/lib/format-date";
import { bytes } from "@/lib/sizes";
import { apiUrl } from "@/lib/api";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { InstancePanelProps } from "@/features/instances/instance";
import {
    engineName,
    isBackupRunning,
    type Backup,
    type BackupSlot,
    type BackupDialog,
} from "./backup";

type BackupSlotCardProps = {
    slot: BackupSlot;
    saved?: Backup;
    available: boolean;
    path: string;
    can: InstancePanelProps["can"];
    advanced: boolean;
    disabled: boolean;
    openDialog: (dialog: BackupDialog) => void;
};

export function BackupSlotCard({
    slot,
    saved,
    available,
    path,
    can,
    advanced,
    disabled,
    openDialog,
}: BackupSlotCardProps) {
    const pending = saved && isBackupRunning(saved);
    const ready = saved?.state === "ready";
    const Icon = slot.storage_engine === "s3" ? Cloud : HardDrive;
    const canCreate =
        (!saved || saved.state === "failed") &&
        available &&
        can(Permission.InstancesBackupsCreate) &&
        can(Permission.InstancesFilesRead);
    const canDownload =
        ready &&
        available &&
        can(Permission.InstancesBackupsDownload) &&
        can(Permission.InstancesFilesRead);
    const canRestore =
        ready &&
        available &&
        can(Permission.InstancesBackupsRestore) &&
        can(Permission.InstancesFilesRead) &&
        can(Permission.InstancesFilesWrite);
    const canEdit = saved
        ? !pending && available && can(Permission.InstancesBackupsDelete)
        : can(Permission.InstancesBackupSlots);
    return (
        <article className="backup-slot">
            <div className="guest-bar">
                <div className="guest-tools backup-heading">
                    <span className="guest-icon">
                        <Icon size={20} />
                    </span>
                    <div>
                        <strong>{slot.name}</strong>
                        <small>
                            {engineName(slot.storage_engine)} ·{" "}
                            {bytes(slot.max_bytes)} max
                            {!saved && " · Empty"}
                        </small>
                    </div>
                </div>
                <div className="guest-tools">
                    {canCreate && (
                        <Button
                            className="secondary"
                            disabled={disabled}
                            onClick={() => openDialog({ kind: "create", slot })}
                        >
                            <Archive /> {saved ? "Try again" : "Back up"}
                        </Button>
                    )}
                    {canDownload && (
                        <Button className="secondary" asChild>
                            <a
                                href={
                                    apiUrl(path + "/" + saved.id + "/download")
                                        .href
                                }
                                download
                            >
                                <Download /> Download
                            </a>
                        </Button>
                    )}
                    {canRestore && (
                        <Button
                            className="secondary"
                            disabled={disabled}
                            onClick={() =>
                                openDialog({
                                    kind: "restore",
                                    backup: saved,
                                })
                            }
                        >
                            <FolderClock /> Restore
                        </Button>
                    )}
                    {canEdit && (
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    aria-label={"Options for " + slot.name}
                                    className="icon-button"
                                >
                                    <Ellipsis />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                className="menu-content"
                                align="end"
                            >
                                {!saved && (
                                    <DropdownMenuItem
                                        className="menu-item"
                                        onSelect={() =>
                                            openDialog({
                                                kind: "slot",
                                                slot,
                                            })
                                        }
                                    >
                                        <Pencil /> Edit slot
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                    variant="destructive"
                                    className="menu-item instance-delete"
                                    onSelect={() =>
                                        openDialog(
                                            saved
                                                ? {
                                                      kind: "delete",
                                                      backup: saved,
                                                  }
                                                : {
                                                      kind: "remove",
                                                      slot,
                                                  },
                                        )
                                    }
                                >
                                    <Trash2 />{" "}
                                    {saved ? "Delete backup" : "Remove slot"}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>
            {!available && (
                <small>
                    This storage engine is unavailable. Check the node’s
                    configuration.
                </small>
            )}
            {saved && <BackupDetails saved={saved} advanced={advanced} />}
        </article>
    );
}

function BackupDetails({
    saved,
    advanced,
}: {
    saved: Backup;
    advanced: boolean;
}) {
    const pending = isBackupRunning(saved);
    const ready = saved.state === "ready";
    return (
        <div className="backup-info">
            <div className="guest-bar">
                <strong>{saved.name}</strong>
                {pending ? (
                    <span className="guest-tools" role="status">
                        <LoaderCircle className="spin" size={14} />
                        {saved.state === "creating"
                            ? "Backing up…"
                            : "Restoring…"}
                    </span>
                ) : (
                    <small>
                        {saved.state === "failed"
                            ? "Backup failed"
                            : bytes(saved.size_bytes)}{" "}
                        · {formatDate(saved.created_at.replace(" ", "T") + "Z")}
                    </small>
                )}
            </div>
            {saved.message && <ErrorNotice message={saved.message} />}
            {ready && !saved.message && saved.restore_path && (
                <small>Restored to {saved.restore_path}</small>
            )}
            {saved.skipped > 0 && (
                <small>
                    Skipped {saved.skipped} links, special files or mounted
                    folders.
                </small>
            )}
            <details>
                <summary>
                    {saved.application_id
                        ? "Application files"
                        : "Instance files"}{" "}
                    ·{" "}
                    {saved.include.includes("/")
                        ? "All files"
                        : saved.include.length + " selected"}
                    {saved.exclude.length > 0 &&
                        " · " + saved.exclude.length + " excluded"}
                </summary>
                <small>
                    Included ·{" "}
                    {saved.include
                        .map((path) =>
                            path === "/" ? "All files" : path.slice(1),
                        )
                        .join(", ")}
                </small>
                {!!saved.exclude.length && (
                    <small>
                        Excluded ·{" "}
                        {saved.exclude.map((path) => path.slice(1)).join(", ")}
                    </small>
                )}
                {advanced && saved.sha256 && (
                    <small>
                        SHA-256 · <code>{saved.sha256}</code>
                    </small>
                )}
            </details>
        </div>
    );
}
