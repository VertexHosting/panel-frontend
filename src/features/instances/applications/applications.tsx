"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import type { InstancePanelProps } from "@/features/instances/instance";
import { ConsoleStream } from "@/features/instances/console-stream";
import type { App } from "./application";
import { ApplicationPower } from "./application-power";
import { ApplicationForm } from "./application-form";

type Agent = { state: string; version?: string; protocol?: number };

const agentActions = ["install", "update", "repair", "remove"] as const;
type AgentAction = `agent/${(typeof agentActions)[number]}`;
type ConfirmAction = AgentAction | "delete" | "kill";
type Dialog = "" | "new" | "edit" | ConfirmAction;

function describeAction(action: ConfirmAction) {
    if (action === "delete")
        return "Remove the stopped application’s configuration and service. Files will remain.";
    if (action === "kill")
        return "Immediately terminate the process. Unsaved data may be lost.";
    return "vNode Agent is required to manage applications on this instance. Removing it disables those controls until you reinstall it.";
}

export function Applications({ base, can, advanced }: InstancePanelProps) {
    const path = base + "/applications";
    const list = useApiData<App[]>(
        can(Permission.InstancesAppsView) ? path : null,
    );
    const agent = useApiData<Agent>(
        advanced && can(Permission.InstancesAgentView) ? base + "/agent" : null,
    );
    const [selected, setSelected] = useState("");
    const [dialog, setDialog] = useState<Dialog>("");
    const [consoleOpen, setConsoleOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const current =
        list.data?.find((app) => app.id === selected) ??
        list.data?.find((app) => app.primary) ??
        list.data?.[0];
    const target = path + "/" + current?.id;
    const detail = usePolledApiData<App>(
        current ? target : null,
        6000,
        !!current,
    );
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

    async function saveApplication(body: unknown) {
        const creating = dialog === "new";
        const result = await api<App>(
            creating ? path : target,
            creating ? "POST" : "PUT",
            body,
        );
        setSelected(result.id);
        setConsoleOpen(false);
        refresh();
    }

    async function confirmAction(action: ConfirmAction) {
        setBusy(true);
        try {
            switch (action) {
                case "delete":
                    await api(target, "DELETE");
                    setSelected("");
                    setConsoleOpen(false);
                    break;
                case "kill":
                    await api(target + "/kill", "POST");
                    break;
                case "agent/remove":
                    await api(base + "/agent", "DELETE");
                    break;
                default:
                    await api(base + "/" + action, "POST");
            }
            toast.success("Changes applied");
        } finally {
            setBusy(false);
            refresh();
        }
    }

    return (
        <>
            {can(Permission.InstancesAppsView) && (
                <section className="guest-card">
                    <div className="guest-bar application-heading">
                        {app && list.data && list.data.length > 1 ? (
                            <NativeSelect
                                aria-label="Select application"
                                value={app.id}
                                onChange={(e) => {
                                    setSelected(e.target.value);
                                    setConsoleOpen(false);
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
                        {can(Permission.InstancesAppsManage) && (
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
                                    can(Permission.InstancesAppsManage) && (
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
                                {can(Permission.InstancesAppsPower) && (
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
                                {can(Permission.InstancesAppsConsole) && (
                                    <Button
                                        className="secondary"
                                        onClick={() =>
                                            setConsoleOpen(!consoleOpen)
                                        }
                                    >
                                        {consoleOpen
                                            ? "Close console"
                                            : "Open console"}
                                    </Button>
                                )}
                                {can(Permission.InstancesAppsManage) && (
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
            {consoleOpen && app && can(Permission.InstancesAppsConsole) && (
                <ConsoleStream
                    key={target}
                    kind="console"
                    application={app.config.name}
                    path={target + "/console"}
                />
            )}
            {advanced && can(Permission.InstancesAgentView) && (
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
                        {can(Permission.InstancesAgentManage) && (
                            <div className="guest-tools">
                                {agentActions.map((action) => (
                                    <Button
                                        className="secondary"
                                        disabled={busy}
                                        key={action}
                                        onClick={() =>
                                            setDialog(`agent/${action}`)
                                        }
                                    >
                                        {action[0].toUpperCase() +
                                            action.slice(1)}
                                    </Button>
                                ))}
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
                        save={saveApplication}
                    />
                ) : (
                    dialog && (
                        <Confirm
                            title={
                                dialog.startsWith("agent/")
                                    ? "Change vNode Agent?"
                                    : "Change " + config?.name + "?"
                            }
                            description={describeAction(dialog)}
                            action={dialog.replace("agent/", "")}
                            confirmation={
                                dialog === "delete" ? config?.name : undefined
                            }
                            onClose={() => setDialog("")}
                            onConfirm={() => confirmAction(dialog)}
                        />
                    )
                )}
            </AnimatePresence>
        </>
    );
}
