"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { usePolling } from "@/lib/use-polled-api-data";
import { bytes } from "@/lib/sizes";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import type { InstancePanelProps } from "@/features/instances/instance";
import type { App } from "@/features/instances/applications/application";
import { isBackupRunning, type BackupList, type BackupDialog } from "./backup";
import {
    BackupSlotForm,
    CreateBackupForm,
    RestoreBackupForm,
} from "./backup-forms";
import { BackupSlotCard } from "./backup-slot-card";
import "./backups.css";

export function Backups({
    base,
    can,
    advanced,
    offline,
}: InstancePanelProps & { offline: boolean }) {
    const path = base + "/backups";
    const list = useApiData<BackupList>(path);
    const [dialog, openDialog] = useState<BackupDialog | null>(null);
    const { data } = list;
    const busy = data?.backups.some(isBackupRunning) ?? false;
    usePolling(!!data && !list.refreshing, busy ? 2500 : 30000, list.refresh);
    const apps = useApiData<App[]>(
        can(Permission.InstancesAppsView) && dialog?.kind === "create"
            ? base + "/applications"
            : null,
    );
    const manage = can(Permission.InstancesBackupSlots);
    const create =
        can(Permission.InstancesBackupsCreate) &&
        can(Permission.InstancesFilesRead);
    const close = () => openDialog(null);
    const save = async (
        target: string,
        method: string,
        body: unknown,
        message: string,
    ) => {
        await api(path + target, method, body);
        toast.success(message);
        void list.refresh();
    };
    if (!data)
        return list.error ? (
            <ErrorNotice message={list.error} retry={list.refresh} />
        ) : (
            <Skeleton />
        );
    const used = data.backups.filter(
        (backup) => backup.state !== "failed",
    ).length;
    const total = data.backups.reduce(
        (sum, backup) => sum + backup.size_bytes,
        0,
    );
    return (
        <section
            className="guest-card backup-library"
            data-vp="instance-backups"
        >
            <header className="guest-bar">
                <div>
                    <h2>Backups</h2>
                    {!!data.slots.length && (
                        <small>
                            {used} of {data.slots.length} slots used ·{" "}
                            {bytes(total)} stored
                        </small>
                    )}
                </div>
                <div className="guest-tools">
                    <Button
                        aria-label="Refresh backups"
                        className="icon-button"
                        disabled={list.refreshing}
                        onClick={() => void list.refresh()}
                    >
                        <RefreshCw className={list.refreshing ? "spin" : ""} />
                    </Button>
                    {manage && data.slots.length < 100 && (
                        <Button onClick={() => openDialog({ kind: "slot" })}>
                            <Plus /> Add slot
                        </Button>
                    )}
                </div>
            </header>
            {list.error && (
                <ErrorNotice message={list.error} retry={list.refresh} />
            )}
            {!data.slots.length && (
                <p className="muted">
                    {manage
                        ? "Add a slot to choose where to store a backup and how large it can be. Each slot holds one archive."
                        : "An admin needs to add a backup slot to this instance first."}
                </p>
            )}
            {offline && !!data.slots.length && (
                <small>
                    Start the instance to back up or restore files. Saved
                    backups are still available.
                </small>
            )}
            {data.slots.map((slot) => (
                <BackupSlotCard
                    key={slot.id}
                    slot={slot}
                    saved={data.backups.find(
                        (backup) => backup.slot_id === slot.id,
                    )}
                    available={data.storage_engines.includes(
                        slot.storage_engine,
                    )}
                    path={path}
                    can={can}
                    disabled={busy || offline}
                    advanced={advanced}
                    openDialog={openDialog}
                />
            ))}
            <AnimatePresence>
                {dialog?.kind === "slot" && manage && (
                    <BackupSlotForm
                        slot={dialog.slot}
                        backupList={data}
                        close={close}
                        submit={(input) =>
                            save(
                                "/slots" +
                                    (dialog.slot ? "/" + dialog.slot.id : ""),
                                dialog.slot ? "PUT" : "POST",
                                input,
                                dialog.slot ? "Slot updated" : "Slot added",
                            )
                        }
                    />
                )}
                {dialog?.kind === "create" && create && (
                    <CreateBackupForm
                        base={base}
                        key={dialog.slot.id}
                        slot={dialog.slot}
                        apps={apps.data ?? []}
                        loading={
                            can(Permission.InstancesAppsView) && apps.loading
                        }
                        appsError={apps.error}
                        close={close}
                        submit={(input) =>
                            save("", "POST", input, "Backup started")
                        }
                    />
                )}
                {dialog?.kind === "restore" &&
                    can(Permission.InstancesBackupsRestore) && (
                        <RestoreBackupForm
                            backup={dialog.backup}
                            close={close}
                            submit={(input) =>
                                save(
                                    "/" + dialog.backup.id + "/restore",
                                    "POST",
                                    input,
                                    "Restore started",
                                )
                            }
                        />
                    )}
                {dialog?.kind === "delete" &&
                    can(Permission.InstancesBackupsDelete) && (
                        <Confirm
                            title={"Delete " + dialog.backup.name + "?"}
                            action="Delete backup"
                            description="This permanently removes the archive and frees the slot. Your instance files won’t change."
                            onClose={close}
                            onConfirm={() =>
                                save(
                                    "/" + dialog.backup.id,
                                    "DELETE",
                                    undefined,
                                    "Backup deleted",
                                )
                            }
                        />
                    )}
                {dialog?.kind === "remove" && manage && (
                    <Confirm
                        title={"Remove " + dialog.slot.name + "?"}
                        action="Remove slot"
                        description="This reduces the number of backups this instance can keep by one."
                        onClose={close}
                        onConfirm={() =>
                            save(
                                "/slots/" + dialog.slot.id,
                                "DELETE",
                                undefined,
                                "Slot removed",
                            )
                        }
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
