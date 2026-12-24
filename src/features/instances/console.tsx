"use client";

import { useState, type FormEvent } from "react";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { field } from "@/lib/form-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorNotice } from "@/components/feedback";
import type { InstancePanelProps } from "./instance";
import { ConsoleStream } from "./console-stream";

type Output = {
    stdout: string;
    stderr: string;
    exit_code: number;
    truncated: boolean;
};

const modes = [
    {
        id: "terminal",
        label: "Terminal",
        permission: Permission.InstancesTerminal,
    },
    { id: "logs", label: "Follow log", permission: Permission.InstancesLogs },
    { id: "exec", label: "Run command", permission: Permission.InstancesExec },
] as const;

export function Console({ base, can }: InstancePanelProps) {
    const [log, setLog] = useState("");
    const availableModes = modes.filter((mode) => can(mode.permission));
    const [selected, setSelected] = useState(availableModes[0]?.id);
    const mode =
        availableModes.find((item) => item.id === selected)?.id ??
        availableModes[0]?.id;
    const [result, setResult] = useState<Output>();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    function followLog(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const query = new URLSearchParams({
            path: field(form, "path"),
            lines: field(form, "lines"),
        });
        setLog("?" + query);
    }

    async function runCommand(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const command = field(new FormData(event.currentTarget), "command");
        setBusy(true);
        setError("");
        setResult(undefined);
        try {
            const output = await api<Output>(base + "/exec", "POST", {
                command: ["/bin/sh", "-c", command],
            });
            setResult(output);
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : "Unable to run the command.",
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <div className="guest-tools">
                {availableModes.map(({ id, label }) => (
                    <Button
                        key={id}
                        className={mode === id ? "" : "secondary"}
                        onClick={() => setSelected(id)}
                    >
                        {label}
                    </Button>
                ))}
            </div>
            {mode === "terminal" && (
                <ConsoleStream path={base + "/terminal"} kind="terminal" />
            )}
            {mode === "logs" && (
                <>
                    <form className="guest-tools" onSubmit={followLog}>
                        <Input
                            name="path"
                            aria-label="Log file path"
                            required
                            placeholder="/var/log/syslog"
                        />
                        <Input
                            name="lines"
                            aria-label="Initial lines"
                            type="number"
                            min={1}
                            max={1000}
                            defaultValue={100}
                            required
                        />
                        <Button>Follow</Button>
                    </form>
                    {log && (
                        <ConsoleStream
                            key={log}
                            path={base + "/logs" + log}
                            kind="logs"
                        />
                    )}
                </>
            )}
            {mode === "exec" && (
                <>
                    <form className="guest-tools" onSubmit={runCommand}>
                        <Input
                            aria-label="Shell command"
                            required
                            name="command"
                            placeholder="Run as root inside this guest"
                            autoComplete="off"
                        />
                        <Button disabled={busy}>
                            {busy ? "Running…" : "Run"}
                        </Button>
                    </form>
                    {error && <ErrorNotice message={error} />}
                    {result && (
                        <div className="guest-card">
                            <small>
                                Exit {result.exit_code}
                                {result.truncated ? " · Output truncated" : ""}
                            </small>
                            <pre>
                                {result.stdout}
                                {result.stderr}
                            </pre>
                        </div>
                    )}
                </>
            )}
        </>
    );
}
