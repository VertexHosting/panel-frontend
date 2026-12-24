import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { Pencil } from "lucide-react";
import { api } from "@/lib/api";
import { field } from "@/lib/form-data";
import { Confirm } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import {
    InstanceName,
    Limits,
} from "@/features/instances/creation/instance-fields";
import { Assignment, MoveInstance } from "./assignment";
import type { InstancePanelProps } from "./instance";
import type { InstanceAction } from "./power";

export type InstanceDialog =
    | ""
    | "rename"
    | "move"
    | "owner"
    | "resize"
    | "suspend"
    | "unsuspend"
    | "force-stop"
    | "stop"
    | "restart"
    | "delete"
    | "forget";

// The options menu and its confirmation dialogs use the same permission decisions.
export type InstanceActions = {
    active: boolean;
    canRename: boolean;
    canForceStop: boolean;
    suspensionAction: "suspend" | "unsuspend" | null;
    back: string;
    refreshSummary: () => Promise<void>;
    pending: InstanceAction | undefined;
    run: (action: InstanceAction, name: string) => Promise<void>;
};

export function InstanceDialogs({
    context,
    actions,
    dialog,
    ephemeral,
    close,
}: {
    context: InstancePanelProps;
    actions: InstanceActions;
    dialog: InstanceDialog;
    ephemeral?: boolean;
    close: () => void;
}) {
    const router = useRouter();
    const { row, base, refresh } = context;
    const {
        canRename,
        canForceStop,
        suspensionAction,
        back,
        refreshSummary,
        run,
    } = actions;

    async function renameInstance(data: FormData) {
        const name = field(data, "name");
        if (name === row.name) return;
        await api(base + "/name", "PUT", { name });
        await refreshSummary();
    }

    async function updateLimits(form: FormData) {
        const patch: Record<string, number> = {};
        for (const key of ["cpu", "memory_mib", "disk_mib"]) {
            const value = field(form, key);
            if (value) patch[key] = Number(value);
        }
        if (!Object.keys(patch).length)
            throw new Error("Enter at least one limit.");
        await api(base + "/resources", "PATCH", patch);
        refresh();
    }

    async function deleteInstance() {
        const path = dialog === "delete" ? base : base + "/registration";
        await api(path, "DELETE");
        router.replace(back);
    }

    return (
        <AnimatePresence>
            {dialog === "rename" && canRename && (
                <FormDialog
                    title="Rename instance"
                    icon={Pencil}
                    description="Everyone with access will see the new name. The hostname and connection addresses stay the same."
                    action="Rename"
                    onClose={close}
                    submit={renameInstance}
                >
                    <InstanceName value={row.name} />
                </FormDialog>
            )}
            {dialog === "move" && row.can_move && (
                <MoveInstance {...context} onClose={close} />
            )}
            {dialog === "owner" && <Assignment {...context} onClose={close} />}
            {dialog === "resize" && (
                <FormDialog
                    title="Edit limits"
                    action="Apply limits"
                    onClose={close}
                    submit={updateLimits}
                >
                    <Limits />
                    <small>
                        Enter absolute limits. Disk can only grow. Lowering
                        memory can stop processes. Changing CPU replaces
                        pinning.
                    </small>
                </FormDialog>
            )}
            {suspensionAction && dialog === suspensionAction && (
                <Confirm
                    title={
                        row.suspended
                            ? `Unsuspend ${row.name}?`
                            : `Suspend ${row.name}?`
                    }
                    description={
                        row.suspended
                            ? "Restore access for the owner and workspace members. The instance won’t start automatically."
                            : ephemeral
                              ? "This blocks customer access. The instance will stay powered on because stopping an ephemeral instance deletes it."
                              : "This blocks customer access and requests a graceful shutdown. Access stays blocked even if the shutdown fails."
                    }
                    action={row.suspended ? "Unsuspend" : "Suspend"}
                    tone={row.suspended ? "primary" : "danger"}
                    onClose={close}
                    onConfirm={() => {
                        void run(suspensionAction, row.name);
                    }}
                />
            )}
            {canForceStop && dialog === "force-stop" && (
                <Confirm
                    title={`Force stop ${row.name}?`}
                    description={
                        ephemeral
                            ? "This cuts power immediately and permanently deletes this ephemeral instance and its files."
                            : "This cuts power immediately. You could lose unsaved changes or corrupt files." +
                              (ephemeral === false
                                  ? ""
                                  : " Stopping an ephemeral instance also deletes it and its files.")
                    }
                    confirmation={ephemeral ? row.name : undefined}
                    action="Force stop"
                    onClose={close}
                    onConfirm={() => {
                        void run("force-stop", row.name);
                    }}
                />
            )}
            {(dialog === "stop" || dialog === "restart") && (
                <Confirm
                    title={
                        dialog === "restart"
                            ? "Restart instance?"
                            : "Stop instance?"
                    }
                    action={dialog === "restart" ? "Restart" : "Stop"}
                    description={
                        ephemeral
                            ? "This instance is ephemeral. Stopping it permanently deletes the instance and its files."
                            : "Active connections and running processes will be interrupted."
                    }
                    onClose={close}
                    onConfirm={() => {
                        void run(
                            dialog === "restart" ? "restart" : "stop",
                            row.name,
                        );
                    }}
                />
            )}
            {(dialog === "delete" || dialog === "forget") && (
                <Confirm
                    title={
                        dialog === "delete"
                            ? "Delete instance?"
                            : "Remove registration?"
                    }
                    action={
                        dialog === "delete" ? "Delete permanently" : "Remove"
                    }
                    confirmation={row.name}
                    description={
                        dialog === "delete"
                            ? "This destroys the guest, its files and network allocations."
                            : "Remove panel access only if vNode confirms the record is missing."
                    }
                    onClose={close}
                    onConfirm={deleteInstance}
                />
            )}
        </AnimatePresence>
    );
}
