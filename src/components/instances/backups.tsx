"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    Archive,
    Cloud,
    Download,
    Ellipsis,
    FolderClock,
    HardDrive,
    LoaderCircle,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { date, useData } from "@/lib/data";
import { bytes, usePolling } from "@/lib/node-telemetry";
import { field, guestUrl, type GuestContext } from "@/lib/instances";
import { Confirm, ErrorNotice, Skeleton } from "../common";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { primaryApplication, type App } from "./applications";
import { FilePicker, initialSelection } from "./backup-picker";
import { Form } from "./forms";
import "./backups.css";

type Slot = {
    id: string;
    name: string;
    storage_engine: string;
    max_bytes: number;
};
type Backup = {
    id: string;
    slot_id: string;
    name: string;
    state: "creating" | "ready" | "failed" | "restoring";
    application_id: string | null;
    created_at: string;
    size_bytes: number;
    message: string | null;
    restore_path: string | null;
    skipped: number;
    sha256: string | null;
    include: string[];
    exclude: string[];
};
type Inventory = {
    storage_engines: string[];
    max_bytes: number;
    slots: Slot[];
    backups: Backup[];
};
type Dialog =
    | { kind: "slot"; slot?: Slot }
    | { kind: "remove" | "create"; slot: Slot }
    | { kind: "restore" | "delete"; backup: Backup };
const engineName = (engine: string) =>
    engine === "s3" ? "S3" : engine === "local" ? "Local storage" : engine;
const active = (backup: Backup) =>
    backup.state === "creating" || backup.state === "restoring";

export function Backups({
    base,
    can,
    advanced,
    offline,
}: GuestContext & { offline: boolean }) {
    const path = base + "/backups";
    const list = useData<Inventory>(path);
    const [dialog, show] = useState<Dialog | null>(null);
    const { data } = list;
    const busy = data?.backups.some(active) ?? false;
    usePolling(!!data && !list.refreshing, busy ? 2500 : 30000, list.refresh);
    const apps = useData<App[]>(
        can(128) && dialog?.kind === "create" ? base + "/applications" : null,
    );
    const manage = can(184);
    const create = can(180) && can(132);
    const close = () => show(null);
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
    const used = data.backups.filter((b) => b.state !== "failed").length;
    const total = data.backups.reduce((sum, b) => sum + b.size_bytes, 0);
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
                        <Button onClick={() => show({ kind: "slot" })}>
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
            {data.slots.map((slot) => {
                const saved = data.backups.find((b) => b.slot_id === slot.id);
                const available = data.storage_engines.includes(
                    slot.storage_engine,
                );
                const pending = saved && active(saved);
                const ready = saved?.state === "ready";
                const Icon = slot.storage_engine === "s3" ? Cloud : HardDrive;
                return (
                    <article className="backup-slot" key={slot.id}>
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
                                {(!saved || saved.state === "failed") &&
                                    create &&
                                    available && (
                                        <Button
                                            className="secondary"
                                            disabled={busy || offline}
                                            onClick={() =>
                                                show({ kind: "create", slot })
                                            }
                                        >
                                            <Archive />{" "}
                                            {saved ? "Try again" : "Back up"}
                                        </Button>
                                    )}
                                {ready && can(181) && can(132) && available && (
                                    <Button className="secondary" asChild>
                                        <a
                                            href={
                                                guestUrl(
                                                    path +
                                                        "/" +
                                                        saved.id +
                                                        "/download",
                                                ).href
                                            }
                                            download
                                        >
                                            <Download /> Download
                                        </a>
                                    </Button>
                                )}
                                {ready &&
                                    can(182) &&
                                    can(132) &&
                                    can(133) &&
                                    available && (
                                        <Button
                                            className="secondary"
                                            disabled={busy || offline}
                                            onClick={() =>
                                                show({
                                                    kind: "restore",
                                                    backup: saved,
                                                })
                                            }
                                        >
                                            <FolderClock /> Restore
                                        </Button>
                                    )}
                                {((manage && !saved) ||
                                    (saved &&
                                        !pending &&
                                        can(183) &&
                                        available)) && (
                                    <DropdownMenu modal={false}>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                aria-label={
                                                    "Options for " + slot.name
                                                }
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
                                                        show({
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
                                                    show(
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
                                                {saved
                                                    ? "Delete backup"
                                                    : "Remove slot"}
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                )}
                            </div>
                        </div>
                        {!available && (
                            <small>
                                This storage engine is unavailable. Check the
                                node’s configuration.
                            </small>
                        )}
                        {saved && (
                            <div className="backup-info">
                                <div className="guest-bar">
                                    <strong>{saved.name}</strong>
                                    {pending ? (
                                        <span
                                            className="guest-tools"
                                            role="status"
                                        >
                                            <LoaderCircle
                                                className="spin"
                                                size={14}
                                            />
                                            {saved.state === "creating"
                                                ? "Backing up…"
                                                : "Restoring…"}
                                        </span>
                                    ) : (
                                        <small>
                                            {saved.state === "failed"
                                                ? "Backup failed"
                                                : bytes(saved.size_bytes)}{" "}
                                            ·{" "}
                                            {date(
                                                saved.created_at.replace(
                                                    " ",
                                                    "T",
                                                ) + "Z",
                                            )}
                                        </small>
                                    )}
                                </div>
                                {saved.message && (
                                    <ErrorNotice message={saved.message} />
                                )}
                                {ready &&
                                    !saved.message &&
                                    saved.restore_path && (
                                        <small>
                                            Restored to {saved.restore_path}
                                        </small>
                                    )}
                                {saved.skipped > 0 && (
                                    <small>
                                        Skipped {saved.skipped} links, special
                                        files or mounted folders.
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
                                            : saved.include.length +
                                              " selected"}
                                        {saved.exclude.length > 0 &&
                                            " · " +
                                                saved.exclude.length +
                                                " excluded"}
                                    </summary>
                                    <small>
                                        Included ·{" "}
                                        {saved.include
                                            .map((p) =>
                                                p === "/"
                                                    ? "All files"
                                                    : p.slice(1),
                                            )
                                            .join(", ")}
                                    </small>
                                    {!!saved.exclude.length && (
                                        <small>
                                            Excluded ·{" "}
                                            {saved.exclude
                                                .map((p) => p.slice(1))
                                                .join(", ")}
                                        </small>
                                    )}
                                    {advanced && saved.sha256 && (
                                        <small>
                                            SHA-256 ·{" "}
                                            <code>{saved.sha256}</code>
                                        </small>
                                    )}
                                </details>
                            </div>
                        )}
                    </article>
                );
            })}
            <AnimatePresence>
                {dialog?.kind === "slot" && manage && (
                    <SlotForm
                        slot={dialog.slot}
                        inventory={data}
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
                    <CreateForm
                        base={base}
                        key={dialog.slot.id}
                        slot={dialog.slot}
                        apps={apps.data ?? []}
                        loading={can(128) && apps.loading}
                        appsError={apps.error}
                        close={close}
                        submit={(input) =>
                            save("", "POST", input, "Backup started")
                        }
                    />
                )}
                {dialog?.kind === "restore" && can(182) && (
                    <Form
                        title={"Restore " + dialog.backup.name + "?"}
                        action="Restore files"
                        icon={FolderClock}
                        description={
                            "Files will go into a new folder in " +
                            (dialog.backup.application_id
                                ? "the original application"
                                : "the instance file area") +
                            ". Your current files will stay in place."
                        }
                        onClose={close}
                        submit={async (form) => {
                            const name = field(form, "folder");
                            if (
                                !name ||
                                name.includes("/") ||
                                name.includes("\\") ||
                                name === "." ||
                                name === ".."
                            )
                                throw new Error(
                                    "Choose a new folder name without slashes.",
                                );
                            await save(
                                "/" + dialog.backup.id + "/restore",
                                "POST",
                                { destination: "/" + name },
                                "Restore started",
                            );
                        }}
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
                    </Form>
                )}
                {dialog?.kind === "delete" && can(183) && (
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

type FormProps = {
    close: () => void;
    submit: (value: unknown) => Promise<void>;
};
const mib = 1024 ** 2;
function SlotForm({
    inventory,
    slot,
    close,
    submit,
}: FormProps & { inventory: Inventory; slot?: Slot }) {
    return (
        <Form
            title={slot ? "Edit backup slot" : "Add backup slot"}
            icon={HardDrive}
            action={slot ? "Save changes" : "Add slot"}
            onClose={close}
            description="A slot holds one backup. You can change its settings while it’s empty."
            submit={async (form) => {
                const size = Math.round(
                    Number(field(form, "size")) * Number(field(form, "unit")),
                );
                if (
                    !Number.isSafeInteger(size) ||
                    size <= 0 ||
                    size > inventory.max_bytes
                )
                    throw new Error(
                        "Choose a size above zero and up to " +
                            bytes(inventory.max_bytes) +
                            ".",
                    );
                await submit({
                    name: field(form, "name"),
                    storage_engine: field(form, "storage"),
                    max_bytes: size,
                });
            }}
        >
            <Label>
                Slot name
                <Input
                    required
                    name="name"
                    placeholder="Before updates"
                    maxLength={60}
                    defaultValue={
                        slot?.name ?? "Backup " + (inventory.slots.length + 1)
                    }
                />
            </Label>
            <Label>
                Storage
                <NativeSelect
                    name="storage"
                    defaultValue={slot?.storage_engine ?? "local"}
                >
                    {inventory.storage_engines.map((engine) => (
                        <option key={engine} value={engine}>
                            {engineName(engine)}
                        </option>
                    ))}
                </NativeSelect>
            </Label>
            {inventory.storage_engines.length === 1 && (
                <small>Configure S3 on this node to add cloud storage.</small>
            )}
            <Label>
                Maximum archive size
                <div className="backup-size">
                    <Input
                        type="number"
                        name="size"
                        min="0"
                        step="any"
                        required
                        defaultValue={
                            (slot?.max_bytes ??
                                Math.min(5 * 1024 * mib, inventory.max_bytes)) /
                            (1024 * mib)
                        }
                    />
                    <NativeSelect
                        name="unit"
                        aria-label="Size unit"
                        defaultValue={1024 * mib}
                    >
                        <option value={1024 * mib}>GiB</option>
                        <option value={mib}>MiB</option>
                    </NativeSelect>
                </div>
            </Label>
            <small>
                The node allows up to {bytes(inventory.max_bytes)} of source
                files per backup.
            </small>
        </Form>
    );
}

function CreateForm({
    base,
    slot,
    apps,
    loading,
    appsError,
    close,
    submit,
}: FormProps & {
    base: string;
    slot: Slot;
    apps: App[];
    loading: boolean;
    appsError: string;
}) {
    const [chosen, setChosen] = useState<string>();
    const scope = chosen ?? primaryApplication(apps)?.id ?? "";
    const [custom, setCustom] = useState<ReturnType<typeof initialSelection>>();
    const selection = custom ?? initialSelection(scope);
    return (
        <Form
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
            submit={async (form) => {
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
            }}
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
        </Form>
    );
}
