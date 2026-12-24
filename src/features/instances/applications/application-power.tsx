import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { Confirm } from "@/components/dialogs";
import { PowerButtons } from "@/features/instances/power-buttons";
import { usePower } from "@/features/instances/power";
import type { App } from "./application";

export function ApplicationPower({
    app,
    target,
    disabled,
    refresh,
}: {
    app: App;
    target: string;
    disabled: boolean;
    refresh: () => void;
}) {
    const { pending, run } = usePower(target, target);
    const previous = useRef(pending);
    const [confirm, setConfirm] = useState<"stop" | "restart" | null>(null);
    const name = app.config.name;

    useEffect(() => {
        if (previous.current && !pending) refresh();
        previous.current = pending;
    }, [pending, refresh]);

    return (
        <>
            <PowerButtons
                target={name}
                state={app.status?.state}
                disabled={
                    disabled ||
                    app.status?.state === "offline" ||
                    app.status?.state === "agent_unavailable"
                }
                pending={pending}
                onAction={(action) => {
                    if (action === "start") void run(action, name);
                    else setConfirm(action);
                }}
            />
            <AnimatePresence>
                {confirm && (
                    <Confirm
                        title={
                            (confirm === "stop" ? "Stop " : "Restart ") +
                            name +
                            "?"
                        }
                        description="This will disconnect active clients. The instance will stay running."
                        action={confirm === "stop" ? "Stop" : "Restart"}
                        onClose={() => setConfirm(null)}
                        onConfirm={() => {
                            void run(confirm, name);
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
