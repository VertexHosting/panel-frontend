import { useState } from "react";
import { Archive, FolderClock, HardDrive } from "lucide-react";
import { byteLimit, bytes, GB } from "@/lib/sizes";
import { field } from "@/lib/form-data";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { SizeField } from "@/components/forms/size-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormDialog } from "@/components/forms/form-dialog";
import {
    primaryApplication,
    type App,
} from "@/features/instances/applications/application";
import { FilePicker, initialSelection } from "./backup-picker";
import {
    engineName,
    type Backup,
    type BackupSlot,
    type BackupList,
} from "./backup";

type FormProps = {
    close: () => void;
    submit: (value: unknown) => Promise<void>;
};
export function BackupSlotForm({
    backupList,
    slot,
    close,
    submit,
}: FormProps & { backupList: BackupList; slot?: BackupSlot }) {
    async function saveSlot(form: FormData) {
        const size = Number(field(form, "max_bytes"));
        if (
            !Number.isSafeInteger(size) ||
            size <= 0 ||
            size > backupList.max_bytes
        )
            throw new Error(
                "Choose a size above zero and up to " +
                    byteLimit(backupList.max_bytes) +
                    ".",
            );
        await submit({
            name: field(form, "name"),
            storage_engine: field(form, "storage"),
            max_bytes: size,
        });
    }

    return (
        <FormDialog
            title={slot ? "Edit backup slot" : "Add backup slot"}
            icon={HardDrive}
            action={slot ? "Save changes" : "Add slot"}
            onClose={close}
            description="A slot holds one backup. You can change its settings while it’s empty."
            submit={saveSlot}
        >
            <Label>
                Slot name
                <Input
                    required
                    name="name"
                    placeholder="Before updates"
                    maxLength={60}
                    defaultValue={
                        slot?.name ?? "Backup " + (backupList.slots.length + 1)
                    }
                />
            </Label>
            <Label>
                Storage
                <NativeSelect
                    name="storage"
                    defaultValue={slot?.storage_engine ?? "local"}
                >
                    {backupList.storage_engines.map((engine) => (
                        <option key={engine} value={engine}>
                            {engineName(engine)}
                        </option>
                    ))}
                </NativeSelect>
            </Label>
            {backupList.storage_engines.length === 1 && (
                <small>Configure S3 on this node to add cloud storage.</small>
            )}
            <SizeField
                label="Maximum archive size"
                name="max_bytes"
                storage="bytes"
                value={
                    slot?.max_bytes ?? Math.min(5 * GB, backupList.max_bytes)
                }
                required
            />
            <small>
                The node allows up to {byteLimit(backupList.max_bytes)} of
                source files per backup.
            </small>
        </FormDialog>
    );
}

export function CreateBackupForm({
    base,
    slot,
    apps,
    loading,
    appsError,
    close,
    submit,
}: FormProps & {
    base: string;
    slot: BackupSlot;
    apps: App[];
    loading: boolean;
    appsError: string;
}) {
    const [chosen, setChosen] = useState<string>();
    const scope = chosen ?? primaryApplication(apps)?.id ?? "";
    const [custom, setCustom] = useState<ReturnType<typeof initialSelection>>();
    const selection = custom ?? initialSelection(scope);

    async function createBackup(form: FormData) {
        if (loading || !selection.include.length)
            throw new Error("Choose files or folders to back up.");
        if (
            selection.include.length + selection.exclude.length > 256 ||
            new TextEncoder().encode(
                JSON.stringify([selection.include, selection.exclude]),
            ).length > 16384
        )
            throw new Error(
                "Too many selections. Choose whole folders where possible.",
            );
        await submit({
            slot_id: slot.id,
            name: field(form, "name"),
            application_id: scope || null,
            ...selection,
        });
    }

    return (
        <FormDialog
            wide
            title={"Back up to " + slot.name}
            icon={Archive}
            action="Create backup"
            onClose={close}
            disabled={loading || !selection.include.length}
            description={
                "Up to " +
                bytes(slot.max_bytes) +
                " compressed. For a consistent copy, stop the app and leave the instance running."
            }
            submit={createBackup}
        >
            <Label>
                Backup name
                <Input
                    name="name"
                    required
                    maxLength={80}
                    defaultValue={"Backup " + new Date().toLocaleDateString()}
                    placeholder="Before the update"
                />
            </Label>
            {loading ? (
                <Skeleton />
            ) : (
                <>
                    {appsError && <ErrorNotice message={appsError} />}
                    {apps.length > 0 && (
                        <Label>
                            Back up files from
                            <NativeSelect
                                value={scope}
                                onChange={(event) => {
                                    setChosen(event.target.value);
                                    setCustom(undefined);
                                }}
                            >
                                {apps.map((app) => (
                                    <option key={app.id} value={app.id}>
                                        {app.config.name}
                                    </option>
                                ))}
                                <option value="">Instance files</option>
                            </NativeSelect>
                        </Label>
                    )}
                    <FilePicker
                        key={scope}
                        base={base}
                        scope={scope}
                        selection={selection}
                        change={setCustom}
                    />
                    <small>
                        Open a folder to choose individual items. Uncheck
                        anything you want to skip. Links and mounted folders are
                        skipped automatically.
                    </small>
                </>
            )}
        </FormDialog>
    );
}

export function RestoreBackupForm({
    backup,
    close,
    submit,
}: FormProps & { backup: Backup }) {
    async function restoreBackup(form: FormData) {
        const name = field(form, "folder");
        if (
            !name ||
            name.includes("/") ||
            name.includes("\\") ||
            name === "." ||
            name === ".."
        )
            throw new Error("Choose a new folder name without slashes.");
        await submit({ destination: "/" + name });
    }

    return (
        <FormDialog
            title={"Restore " + backup.name + "?"}
            action="Restore files"
            icon={FolderClock}
            description={
                "Files will go into a new folder in " +
                (backup.application_id
                    ? "the original application"
                    : "the instance file area") +
                ". Your current files will stay in place."
            }
            onClose={close}
            submit={restoreBackup}
        >
            <Label>
                New folder
                <Input
                    required
                    name="folder"
                    maxLength={120}
                    defaultValue={
                        "Restored files " +
                        new Date().toISOString().slice(0, 10)
                    }
                />
            </Label>
        </FormDialog>
    );
}
