import { LoaderCircle, Play, RotateCw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InstanceAction, PowerAction } from "./power";

const actions = [
    { action: "start", label: "Start", progress: "Starting…", icon: Play },
    { action: "stop", label: "Stop", progress: "Stopping…", icon: Square },
    {
        action: "restart",
        label: "Restart",
        progress: "Restarting…",
        icon: RotateCw,
    },
] as const;

export function PowerButtons({
    target,
    groupLabel,
    pending,
    disabled,
    state,
    canStart = true,
    canStop = true,
    onAction,
}: {
    target: string;
    groupLabel?: string;
    pending?: InstanceAction;
    disabled: boolean;
    state?: string;
    canStart?: boolean;
    canStop?: boolean;
    onAction: (action: PowerAction) => void;
}) {
    const running = state?.toLowerCase() === "running";
    const stopped = ["stopped", "exited", "failed"].includes(
        state?.toLowerCase() ?? "",
    );

    const visible = actions.filter(({ action }) => {
        if (action !== "stop" && !canStart) return false;
        if (action !== "start" && !canStop) return false;
        if (pending === action) return true;
        return action === "start" ? !running : !stopped;
    });
    if (!visible.length) return null;

    return (
        <div
            className="guest-tools"
            role="group"
            aria-label={target + " power"}
        >
            {groupLabel && <small>{groupLabel}</small>}
            {visible.map(({ action, label, progress, icon: Icon }) => {
                const loading = pending === action;
                return (
                    <Button
                        key={action}
                        className={action === "start" ? undefined : "secondary"}
                        title={label + " " + target}
                        aria-label={label + " " + target}
                        aria-busy={loading}
                        disabled={disabled || !!pending}
                        onClick={() => onAction(action)}
                    >
                        {loading ? <LoaderCircle className="spin" /> : <Icon />}
                        {loading ? progress : label}
                    </Button>
                );
            })}
        </div>
    );
}
