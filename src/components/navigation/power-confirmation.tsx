import { useState } from "react";
import { Dialog } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/features/auth/session";
import type { Instance } from "@/features/instances/instance";
import { useInstanceTelemetry } from "@/features/instances/instance-telemetry";
import { useInstanceAccess } from "@/features/instances/use-instance-access";
import { usePower } from "@/features/instances/power";
import { useApiData } from "@/lib/use-api-data";
import { canPower, instanceDetail, type PowerRequest } from "./command-results";

export function PowerConfirmation({
    target,
    onClose,
}: {
    target: PowerRequest;
    onClose: () => void;
}) {
    const { access } = useAuth();
    const [typed, setTyped] = useState("");
    const { action, admin } = target;
    const id = target.row.id;
    const base =
        (admin ? "/instances/" : "/me/instances/") + encodeURIComponent(id);
    const { pending, run } = usePower(id, base);
    const info = useApiData<Instance>(base);
    const row = info.data;
    const allowed = !!row && canPower(access, { row, admin }, action);
    const can = useInstanceAccess(admin, row?.permissions);
    const { status, details, stats, live, missing, creating, state } =
        useInstanceTelemetry(base, allowed, can);
    const label = { start: "Start", stop: "Stop", restart: "Restart" }[action];

    let unavailable = "";
    if (info.error) unavailable = info.error;
    else if (!row) unavailable = "Checking instance…";
    else if (!allowed) unavailable = "This action is no longer available.";
    else if (status.error) unavailable = status.error;
    else if (!status.data || status.loading || details.loading || stats.loading)
        unavailable = "Checking power state…";
    else if (creating) unavailable = "The instance is still being created.";
    else if (missing) unavailable = "This instance is missing on the vNode.";
    else if (action === "restart" && live?.ephemeral)
        unavailable =
            "Restarting would stop this ephemeral instance and permanently delete it and its files.";
    else if (
        action === "restart" &&
        (details.error || live?.ephemeral !== false)
    )
        unavailable =
            "Couldn’t verify whether this instance would be deleted on stop.";
    else if (action === "start" && state === "running")
        unavailable = "This instance is already running.";
    else if (
        action !== "start" &&
        state &&
        ["stopped", "failed", "exited"].includes(state)
    )
        unavailable = "This instance isn’t running.";

    const instance = row ?? target.row;
    const checkName =
        action === "stop" && (live?.ephemeral !== false || !!details.error);
    let message = "Start this instance now?";
    if (action !== "start") {
        message =
            "Active connections and running processes will be interrupted.";
        if (live?.ephemeral)
            message =
                "This instance is ephemeral. Stopping it permanently deletes the instance and its files.";
        else if (checkName)
            message +=
                " Stopping an ephemeral instance permanently deletes it and its files.";
    }

    return (
        <Dialog
            title={label + " " + instance.name + "?"}
            description={instanceDetail({ row: instance, admin })}
            onClose={onClose}
        >
            <p className="command-warning" role="status">
                {unavailable || message}
            </p>
            {!unavailable && checkName && (
                <label className="command-confirm">
                    Type “{instance.name}” to confirm
                    <Input
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        autoComplete="off"
                    />
                </label>
            )}
            <div className="dialog-actions">
                <Button className="secondary" onClick={onClose}>
                    Cancel
                </Button>
                <Button
                    className={action === "start" ? "primary" : "danger"}
                    disabled={
                        !!unavailable ||
                        !!pending ||
                        (checkName && typed !== instance.name)
                    }
                    onClick={() => {
                        void run(action, instance.name);
                        onClose();
                    }}
                >
                    {label}
                </Button>
            </div>
        </Dialog>
    );
}
