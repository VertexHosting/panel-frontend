import { LoaderCircle, Play, RotateCw, Square } from "lucide-react";
import { Button } from "../ui/button";
import type { PowerAction } from "./power";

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
    pending,
    disabled,
    state,
    canStart = true,
    canStop = true,
    onAction,
}: {
    target: string;
    pending?: PowerAction;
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

    return (
        <div
            className="guest-tools"
            role="group"
            aria-label={target + " power"}
        >
            {actions.map(({ action, label, progress, icon: Icon }) => {
                if (action !== "stop" && !canStart) return null;
                if (action !== "start" && !canStop) return null;
                const loading = pending === action;
                return (
                    <Button
                        key={action}
                        className={action === "start" ? undefined : "secondary"}
                        title={label + " " + target}
                        aria-label={label + " " + target}
                        aria-busy={loading}
                        disabled={
                            disabled ||
                            !!pending ||
                            (action === "start" ? running : stopped)
                        }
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
