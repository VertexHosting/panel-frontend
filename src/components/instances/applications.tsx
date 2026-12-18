"use client";
import { useEffect, useRef, useState } from "react";
import { AppWindow, Star } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { useTelemetry } from "@/lib/node-telemetry";
import {
    type GuestContext,
    field,
    optional,
    parseObject,
} from "@/lib/instances";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";
import { Confirm, ErrorNotice, Skeleton } from "../common";
import { Form, Text } from "./forms";
import { Stream } from "./console";
import { PowerButtons } from "./power-buttons";
import { usePower } from "./power";

type Agent = { state: string; version?: string; protocol?: number };
export type App = {
    id: string;
    primary?: boolean;
    config: {
        name: string;
        command: string;
        args: string[];
        working_directory: string;
        user?: string;
        group?: string;
        environment: Record<string, string>;
        shutdown: { timeout_seconds: number; signal: string; stdin?: string };
    };
    status?: { state: string; exit_code: number | null };
};

function ApplicationPower({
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

export function primaryApplication(apps: App[] | null) {
    return apps?.length === 1 ? apps[0] : apps?.find((app) => app.primary);
}

export function PrimaryConsole({
    base,
    open,
    stopped,
    canControl,
    canStream,
    instanceBusy,
}: {
    base: string;
    canControl: boolean;
    canStream: boolean;
    instanceBusy: boolean;
    open: () => void;
    stopped: boolean;
}) {
    const list = useTelemetry<App[]>(base + "/applications", 30000, true);
    const app = primaryApplication(list.data);
    const target = app ? base + "/applications/" + app.id : null;
    const live = canControl && !stopped && !!target;
    const detail = useTelemetry<App>(live ? target : null, 6000, live);
    if (list.error && !list.data)
        return <ErrorNotice message={list.error} retry={list.refresh} />;
    if (!list.data) return <Skeleton />;
    if (!list.data.length) return null;
    if (!app || stopped)
        return (
            <section className="guest-card">
                <div className="guest-bar">
                    <h2>{app?.config.name ?? "Application console"}</h2>
                    <Button className="secondary" onClick={open}>
                        Applications
                    </Button>
                </div>
                <p className="muted">
                    {!app
                        ? "No primary application selected. Individual consoles are available in Applications."
                        : "Start the instance to connect to the console."}
                </p>
            </section>
        );
    const controls = canControl && target && (
        <ApplicationPower
            key={target}
            target={target}
            app={detail.data?.id === app.id ? detail.data : app}
            disabled={instanceBusy || detail.loading}
            refresh={detail.refresh}
        />
    );
    if (!canStream)
        return (
            <section className="guest-card">
                <div className="guest-bar">
                    <h2>{app.config.name}</h2>
                    {controls}
                </div>
                {detail.error && (
                    <ErrorNotice
                        message={detail.error}
                        retry={detail.refresh}
                    />
                )}
            </section>
        );

    const path = target + "/console";
    return (
        <Stream
            key={path}
            path={path}
            kind="console"
            application={app.config.name}
            openApplications={open}
            controls={controls}
            appState={
                detail.data?.id === app.id
                    ? detail.data.status?.state
                    : undefined
            }
        />
    );
}

export function Applications({ base, can, advanced }: GuestContext) {
    const path = base + "/applications";
    const list = useData<App[]>(can(128) ? path : null);
    const agent = useData<Agent>(advanced && can(126) ? base + "/agent" : null);
    const [selected, setSelected] = useState("");
    const [dialog, setDialog] = useState("");
    const [consoleOpen, setConsole] = useState(false);
    const [busy, setBusy] = useState(false);
    const current =
        list.data?.find((a) => a.id === selected) ??
        list.data?.find((a) => a.primary) ??
        list.data?.[0];
    const target = path + "/" + current?.id;
    const detail = useTelemetry<App>(current ? target : null, 6000, !!current);
    const app =
        detail.data?.id === current?.id ? (detail.data ?? current) : current;
    const config = app?.config;
    const state = app?.status;
    const refresh = () => {
        void list.refresh();
        void detail.refresh();
        void agent.refresh();
    };
    async function setPrimary() {
        if (!current || busy) return;
        setBusy(true);
        try {
            await api(base + "/primary-application", "PUT", {
                application_id: current.id,
            });
            setSelected(current.id);
            await list.refresh();
            toast.success(
                current.config.name + " is now the primary application",
            );
        } catch (reason) {
            toast.error((reason as Error).message);
        } finally {
            setBusy(false);
        }
    }
    const run = async (action: string) => {
        setBusy(true);
        try {
            if (action.startsWith("agent/")) {
                await api(
                    base + "/" + (action === "agent/remove" ? "agent" : action),
                    action === "agent/remove" ? "DELETE" : "POST",
                );
            } else if (action === "delete") {
                await api(target, "DELETE");
                setSelected("");
                setConsole(false);
            } else await api(target + "/" + action, "POST");
            toast.success("Changes applied");
        } finally {
            setBusy(false);
            refresh();
        }
    };
    return (
        <>
            {can(128) && (
                <section className="guest-card">
                    <div className="guest-bar application-heading">
                        {app && list.data && list.data.length > 1 ? (
                            <NativeSelect
                                aria-label="Select application"
                                value={app.id}
                                onChange={(e) => {
                                    setSelected(e.target.value);
                                    setConsole(false);
                                }}
                            >
                                {list.data.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.config.name}
                                    </option>
                                ))}
                            </NativeSelect>
                        ) : app ? (
                            <h2>{app.config.name}</h2>
                        ) : null}
                        {can(129) && (
                            <Button onClick={() => setDialog("new")}>
                                Add application
                            </Button>
                        )}
                    </div>
                    {list.error && (
                        <ErrorNotice
                            message={list.error}
                            retry={list.refresh}
                        />
                    )}
                    {list.loading ? (
                        <Skeleton />
                    ) : !app ? (
                        <p className="muted">No managed applications</p>
                    ) : (
                        <>
                            <div className="guest-bar">
                                <div>
                                    <strong>
                                        {state?.state ?? "Checking status…"}
                                    </strong>
                                    {state?.exit_code != null &&
                                        " · Exit " + state.exit_code}
                                    {advanced && (
                                        <code>
                                            {app.config.working_directory}
                                        </code>
                                    )}
                                </div>
                                {current?.primary ? (
                                    <span className="primary-app">
                                        <Star size={15} fill="currentColor" />
                                        Primary
                                    </span>
                                ) : (
                                    can(129) && (
                                        <Button
                                            className="secondary"
                                            disabled={busy}
                                            onClick={setPrimary}
                                        >
                                            <Star size={15} />
                                            Set as primary
                                        </Button>
                                    )
                                )}
                            </div>
                            {detail.error && (
                                <ErrorNotice
                                    message={detail.error}
                                    retry={detail.refresh}
                                />
                            )}
                            <div className="guest-tools">
                                {can(130) && (
                                    <>
                                        <ApplicationPower
                                            key={target}
                                            target={target}
                                            app={app}
                                            disabled={busy || detail.loading}
                                            refresh={detail.refresh}
                                        />
                                        {advanced && (
                                            <Button
                                                className="secondary"
                                                disabled={busy}
                                                onClick={() =>
                                                    setDialog("kill")
                                                }
                                            >
                                                Kill
                                            </Button>
                                        )}
                                    </>
                                )}
                                {can(131) && (
                                    <Button
                                        className="secondary"
                                        onClick={() => setConsole(!consoleOpen)}
                                    >
                                        {consoleOpen
                                            ? "Close console"
                                            : "Open console"}
                                    </Button>
                                )}
                                {can(129) && (
                                    <>
                                        <Button
                                            className="secondary"
                                            onClick={() => setDialog("edit")}
                                        >
                                            Edit
                                        </Button>
                                        <Button
                                            className="danger"
                                            disabled={
                                                state?.state === "running"
                                            }
                                            onClick={() => setDialog("delete")}
                                        >
                                            Delete
                                        </Button>
                                    </>
                                )}
                            </div>
                        </>
                    )}
                </section>
            )}
            {consoleOpen && app && can(131) && (
                <Stream
                    key={target}
                    kind="console"
                    application={app.config.name}
                    path={target + "/console"}
                />
            )}
            {advanced && can(126) && (
                <details className="guest-json">
                    <summary>vNode Agent</summary>
                    <div className="guest-bar">
                        <div>
                            <small>
                                {agent.data
                                    ? [
                                          agent.data.state,
                                          agent.data.version,
                                          agent.data.protocol
                                              ? "Protocol " +
                                                agent.data.protocol
                                              : null,
                                      ]
                                          .filter(Boolean)
                                          .join(" · ")
                                    : agent.error || "Checking…"}
                            </small>
                        </div>
                        {can(127) && (
                            <div className="guest-tools">
                                {["install", "update", "repair", "remove"].map(
                                    (a) => (
                                        <Button
                                            className="secondary"
                                            disabled={busy}
                                            key={a}
                                            onClick={() =>
                                                setDialog("agent/" + a)
                                            }
                                        >
                                            {a[0].toUpperCase() + a.slice(1)}
                                        </Button>
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                </details>
            )}
            <AnimatePresence>
                {dialog === "new" || dialog === "edit" ? (
                    <ApplicationForm
                        key={dialog}
                        initial={dialog === "edit" ? config : undefined}
                        onClose={() => setDialog("")}
                        save={async (body) => {
                            const result = await api<App>(
                                dialog === "new" ? path : target,
                                dialog === "new" ? "POST" : "PUT",
                                body,
                            );
                            setSelected(result.id);
                            setConsole(false);
                            refresh();
                        }}
                    />
                ) : (
                    dialog && (
                        <Confirm
                            title={
                                dialog.startsWith("agent/")
                                    ? "Change vNode Agent?"
                                    : "Change " + config?.name + "?"
                            }
                            description={
                                dialog === "delete"
                                    ? "Remove the stopped application’s configuration and service. Files will remain."
                                    : dialog.startsWith("agent/")
                                      ? "vNode Agent is required to manage applications on this instance. Removing it disables those controls until you reinstall it."
                                      : dialog === "kill"
                                        ? "Immediately terminate the process. Unsaved data may be lost."
                                        : "Active clients may be disconnected."
                            }
                            action={dialog.replace("agent/", "")}
                            confirmation={
                                dialog === "delete" ? config?.name : undefined
                            }
                            onClose={() => setDialog("")}
                            onConfirm={() => run(dialog)}
                        />
                    )
                )}
            </AnimatePresence>
        </>
    );
}

function ApplicationForm({
    initial,
    onClose,
    save,
}: {
    initial?: App["config"];
    onClose: () => void;
    save: (data: unknown) => Promise<void>;
}) {
    return (
        <Form
            title={initial ? "Edit application" : "Add application"}
            icon={initial ? undefined : AppWindow}
            action="Save"
            wide
            onClose={onClose}
            submit={async (form) => {
                const values = parseObject(field(form, "environment")) ?? {};
                if (Object.values(values).some((v) => typeof v !== "string"))
                    throw new Error("Environment values must be strings.");
                const args = String(form.get("args") ?? "");
                await save({
                    name: field(form, "name"),
                    user: optional(form, "user"),
                    group: optional(form, "group"),
                    command: field(form, "command"),
                    working_directory: field(form, "directory"),
                    args: args ? args.split("\n") : [],
                    environment: values,
                    shutdown: {
                        timeout_seconds: Number(form.get("timeout")),
                        signal: field(form, "signal"),
                        stdin: optional(form, "stdin"),
                    },
                });
            }}
        >
            <Text
                name="name"
                label="Name"
                placeholder="api"
                value={initial?.name}
                required
            />
            <Text
                name="command"
                label="Executable"
                placeholder="/usr/local/bin/api"
                value={initial?.command}
                required
            />
            <Text
                name="args"
                label="Arguments · one per line"
                placeholder={"--port\n8080"}
                multi
                value={initial?.args.join("\n")}
            />
            <Text
                name="directory"
                label="Working directory"
                placeholder="/srv/api"
                required
                value={initial?.working_directory}
            />
            <div className="guest-grid">
                <Text
                    name="user"
                    label="User"
                    placeholder="Guest root"
                    value={initial?.user}
                />
                <Text
                    name="group"
                    label="Group"
                    placeholder="api"
                    value={initial?.group}
                />
            </div>
            <Text
                name="environment"
                label="Environment · JSON"
                multi
                value={JSON.stringify(initial?.environment ?? {}, null, 4)}
            />
            <div className="guest-grid">
                <Label>
                    Stop signal
                    <NativeSelect
                        name="signal"
                        defaultValue={initial?.shutdown.signal}
                    >
                        <option value="term">SIGTERM</option>
                        <option value="int">SIGINT</option>
                    </NativeSelect>
                </Label>
                <Label>
                    Timeout · seconds
                    <Input
                        name="timeout"
                        required
                        type="number"
                        min={1}
                        defaultValue={initial?.shutdown.timeout_seconds ?? 15}
                    />
                </Label>
            </div>
            <Text
                name="stdin"
                label="Shutdown input"
                value={initial?.shutdown.stdin}
            />
            <small>
                {initial
                    ? "Changes take effect on the next start."
                    : "Requires systemd. vNode Agent installs automatically if missing."}
            </small>
        </Form>
    );
}
