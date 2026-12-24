"use client";
import { byteLimit, byteLimits } from "@/lib/sizes";
import { useEffect, useRef, useState } from "react";
import {
    Blocks,
    ChevronRight,
    CornerDownLeft,
    Ellipsis,
    PlugZap,
    Unplug,
} from "lucide-react";
import { api } from "@/lib/api";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { type GuestContext, guestUrl, field } from "@/lib/instances";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ErrorNotice } from "../common";
import "@xterm/xterm/css/xterm.css";

type Output = {
    stdout: string;
    stderr: string;
    exit_code: number;
    truncated: boolean;
};

export function Console({ base, can }: GuestContext) {
    const [log, setLog] = useState("");
    const [mode, setMode] = useState(
        can(124) ? "terminal" : can(125) ? "logs" : "exec",
    );
    const [result, setResult] = useState<Output>();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    return (
        <>
            <div className="guest-tools">
                {(["terminal", "logs", "exec"] as const).map(
                    (name, i) =>
                        can([124, 125, 123][i]) && (
                            <Button
                                key={name}
                                className={mode === name ? "" : "secondary"}
                                onClick={() => setMode(name)}
                            >
                                {["Terminal", "Follow log", "Run command"][i]}
                            </Button>
                        ),
                )}
            </div>
            {mode === "terminal" && (
                <Stream path={base + "/terminal"} kind="terminal" />
            )}
            {mode === "logs" && (
                <>
                    <form
                        className="guest-tools"
                        onSubmit={(e) => {
                            e.preventDefault();
                            const data = new FormData(e.currentTarget);
                            setLog(
                                "?" +
                                    new URLSearchParams({
                                        path: field(data, "path"),
                                        lines: field(data, "lines"),
                                    }),
                            );
                        }}
                    >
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
                        <Stream
                            key={log}
                            path={base + "/logs" + log}
                            kind="logs"
                        />
                    )}
                </>
            )}
            {mode === "exec" && (
                <>
                    <form
                        className="guest-tools"
                        onSubmit={async (e) => {
                            e.preventDefault();
                            setBusy(true);
                            setError("");
                            setResult(undefined);
                            try {
                                setResult(
                                    await api<Output>(base + "/exec", "POST", {
                                        command: [
                                            "/bin/sh",
                                            "-c",
                                            field(
                                                new FormData(e.currentTarget),
                                                "command",
                                            ),
                                        ],
                                    }),
                                );
                            } catch (err) {
                                setError((err as Error).message);
                            } finally {
                                setBusy(false);
                            }
                        }}
                    >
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

export function Stream({
    path,
    kind,
    application,
    openApplications,
    controls,
    appState,
}: {
    controls?: React.ReactNode;
    appState?: string;
    application?: string;
    openApplications?: () => void;
    path: string;
    kind: "terminal" | "console" | "logs";
}) {
    const mount = useRef<HTMLDivElement>(null);
    const socket = useRef<WebSocket | null>(null);
    const [state, setState] = useState("Connecting");
    const [attempt, setAttempt] = useState(0);
    const [output, setOutput] = useState("");
    const [error, setError] = useState("");
    const follow = useRef(true);
    const interactive = kind === "terminal";
    useEffect(() => {
        let cancelled = false;
        let dispose = () => {};
        let ws: WebSocket | undefined;
        const decoder = new TextDecoder();
        const append = (text: string) =>
            setOutput((old) => (old + text).slice(-200000));
        async function start() {
            setState("Connecting");
            follow.current = true;
            setOutput("");
            setError("");
            const url = guestUrl(path);
            url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
            let consume = (data: ArrayBuffer) =>
                append(decoder.decode(data, { stream: true }));
            let focus = () => {};
            if (interactive) {
                const [{ Terminal }, { FitAddon }] = await Promise.all([
                    import("@xterm/xterm"),
                    import("@xterm/addon-fit"),
                ]);
                if (cancelled || !mount.current) return;
                const terminal = new Terminal({
                    cursorBlink: true,
                    fontSize: 13,
                    scrollback: 4000,
                    theme: {
                        background: "#111115",
                        foreground: "#eeeef2",
                        cursor: "#94a5ff",
                    },
                });
                const fit = new FitAddon();
                terminal.loadAddon(fit);
                terminal.open(mount.current);
                fit.fit();
                const resize = () => {
                    if (ws?.readyState === WebSocket.OPEN)
                        ws.send(
                            JSON.stringify({
                                type: "resize",
                                cols: terminal.cols,
                                rows: terminal.rows,
                            }),
                        );
                };
                const observer = new ResizeObserver(() => fit.fit());
                observer.observe(mount.current);
                terminal.onResize(resize);
                terminal.onData((text) => {
                    const bytes = new TextEncoder().encode(text);
                    for (
                        let i = 0;
                        i < bytes.length && ws?.readyState === WebSocket.OPEN;
                        i += 16384
                    )
                        ws.send(bytes.slice(i, i + 16384));
                });
                url.searchParams.set("cols", String(terminal.cols));
                url.searchParams.set("rows", String(terminal.rows));
                consume = (data) => terminal.write(new Uint8Array(data));
                focus = () => {
                    resize();
                    terminal.focus();
                };
                dispose = () => {
                    observer.disconnect();
                    terminal.dispose();
                };
            }
            if (cancelled) return;
            ws = new WebSocket(url);
            socket.current = ws;
            ws.binaryType = "arraybuffer";
            ws.onopen = () => {
                if (!cancelled) {
                    setState("Connected");
                    focus();
                }
            };
            ws.onmessage = (e) => {
                if (cancelled) return;
                if (e.data instanceof ArrayBuffer) return consume(e.data);
                if (kind === "console") {
                    try {
                        const frame = JSON.parse(e.data);
                        if (frame.type === "output") append(frame.data);
                        if (frame.type === "error") setError(frame.message);
                        if (frame.type === "status")
                            append("[" + frame.status.state + "]\n");
                    } catch {
                        setError("Invalid console frame");
                    }
                } else if (!interactive) append(e.data);
            };
            ws.onerror = () => {
                if (!cancelled)
                    setError(
                        "Unable to connect. Check the guest, permissions and WebSocket proxy.",
                    );
            };
            ws.onclose = () => {
                if (!cancelled) setState("Disconnected");
            };
        }
        void start().catch((e) => {
            if (!cancelled) {
                setState("Disconnected");
                setError(e.message);
            }
        });
        return () => {
            cancelled = true;
            ws?.close();
            socket.current = null;
            dispose();
        };
    }, [path, kind, interactive, attempt]);
    const log = useRef<HTMLPreElement>(null);
    useEffect(() => {
        const el = log.current;
        if (el && follow.current) el.scrollTop = el.scrollHeight;
    }, [output]);
    return (
        <section
            data-vp="console"
            className={
                "guest-card" + (openApplications ? " primary-console" : "")
            }
        >
            <div className="guest-bar stream-header">
                <div className="stream-title">
                    <h2>
                        {application ??
                            (interactive ? "Guest shell" : "Log stream")}
                    </h2>
                    <small
                        className="console-state"
                        data-connected={state === "Connected"}
                        role="status"
                    >
                        {appState &&
                            appState[0]?.toUpperCase() +
                                appState.slice(1).replaceAll("_", " ") +
                                " · "}
                        {kind === "console" && "Console "}
                        {state.toLowerCase()}
                    </small>
                </div>
                <div className="guest-tools stream-actions">
                    {controls}
                    {state === "Disconnected" ? (
                        <Button
                            className="secondary"
                            size="sm"
                            onClick={() => setAttempt((a) => a + 1)}
                        >
                            <PlugZap /> Reconnect
                        </Button>
                    ) : (
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    className="icon-button"
                                    size="icon-sm"
                                    aria-label="Console options"
                                >
                                    <Ellipsis />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                className="menu-content"
                                align="end"
                                sideOffset={5}
                            >
                                {openApplications && (
                                    <DropdownMenuItem
                                        className="menu-item"
                                        onSelect={openApplications}
                                    >
                                        <Blocks /> Applications
                                    </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                    className="menu-item"
                                    disabled={state !== "Connected"}
                                    onSelect={() => socket.current?.close()}
                                >
                                    <Unplug /> Disconnect
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>
            {error && <ErrorNotice message={error} />}
            {interactive ? (
                <div className="guest-terminal" ref={mount} />
            ) : (
                <div className="stream-screen">
                    <pre
                        className="guest-log"
                        ref={log}
                        onScroll={(event) => {
                            const el = event.currentTarget;
                            follow.current =
                                el.scrollHeight -
                                    el.scrollTop -
                                    el.clientHeight <
                                48;
                        }}
                    >
                        {output}
                    </pre>
                    {kind === "console" && (
                        <form
                            data-vp="console-command"
                            className="stream-command"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const data = new FormData(e.currentTarget);
                                if (
                                    socket.current?.readyState !==
                                    WebSocket.OPEN
                                )
                                    return;
                                const line = String(data.get("input")) + "\n";
                                if (
                                    new TextEncoder().encode(line).length >
                                    byteLimits.consoleInput
                                )
                                    return setError(
                                        `Input exceeds ${byteLimit(byteLimits.consoleInput)}.`,
                                    );
                                socket.current.send(
                                    JSON.stringify({
                                        type: "input",
                                        data: line,
                                    }),
                                );
                                e.currentTarget.reset();
                            }}
                        >
                            <ChevronRight size={17} aria-hidden="true" />
                            <Input
                                autoComplete="off"
                                name="input"
                                aria-label="Application command"
                                spellCheck={false}
                                autoCapitalize="none"
                                disabled={state !== "Connected"}
                                placeholder="Send a command"
                            />
                            <Button
                                type="submit"
                                className="icon-button"
                                size="icon-sm"
                                aria-label="Send command"
                                title="Send command (Enter)"
                                disabled={state !== "Connected"}
                            >
                                <CornerDownLeft />
                            </Button>
                        </form>
                    )}
                </div>
            )}
        </section>
    );
}
