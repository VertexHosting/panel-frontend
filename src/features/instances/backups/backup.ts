export type BackupSlot = {
    id: string;
    name: string;
    storage_engine: string;
    max_bytes: number;
};
export type Backup = {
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
export type BackupList = {
    storage_engines: string[];
    max_bytes: number;
    slots: BackupSlot[];
    backups: Backup[];
};
export type BackupDialog =
    | { kind: "slot"; slot?: BackupSlot }
    | { kind: "remove" | "create"; slot: BackupSlot }
    | { kind: "restore" | "delete"; backup: Backup };
export function engineName(engine: string) {
    if (engine === "s3") return "S3";
    if (engine === "local") return "Local storage";
    return engine;
}

export function isBackupRunning(backup: Backup) {
    return backup.state === "creating" || backup.state === "restoring";
}
