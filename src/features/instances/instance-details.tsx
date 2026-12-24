"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Tabs } from "radix-ui";
import {
    Archive,
    LayoutDashboard,
    Blocks,
    SlidersHorizontal,
    FolderClosed,
    Network,
    Terminal,
    PackageOpen,
    type LucideIcon,
} from "lucide-react";
import { Permission, hasPermission } from "@/lib/permissions";
import { api, ApiError } from "@/lib/api";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import {
    MotionTabList,
    NavigationIndicator,
} from "@/components/navigation/indicator";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { useAuth } from "@/features/auth/session";
import { Interfaces } from "@/features/vnodes/report";
import { Networking } from "@/features/instances/networking/network";
import { Files } from "@/features/instances/files/files";
import { Backups } from "@/features/instances/backups/backups";
import { Applications } from "@/features/instances/applications/applications";
import { Menus } from "@/features/instances/menus/menus";
import { usePower } from "./power";
import type { Instance } from "./instance";
import { useAdvancedInstanceControls } from "./use-advanced-instance-controls";
import { useInstanceAccess } from "./use-instance-access";
import { Console } from "./console";
import { useInstanceTelemetry } from "./instance-telemetry";
import { InstanceHeader } from "./instance-header";
import {
    InstanceDialogs,
    type InstanceActions,
    type InstanceDialog,
} from "./instance-dialogs";
import { InstanceOverview } from "./instance-overview";
import { Provisioning } from "./provisioning";
import "@/features/vnodes/monitor.css";
import "./instances.css";
import { InstanceUnavailable } from "./instance-unavailable";

const instanceRefreshSeconds = 15;

const tabIcons: Record<string, LucideIcon> = {
    Overview: LayoutDashboard,
    Menus: SlidersHorizontal,
    Applications: Blocks,
    Files: FolderClosed,
    Backups: Archive,
    Networking: Network,
    Console: Terminal,
    Provisioning: PackageOpen,
};

async function loadInstance(path: string): Promise<Instance | "suspended"> {
    try {
        return await api<Instance>(path);
    } catch (error) {
        if (
            error instanceof ApiError &&
            error.status === 403 &&
            (error.reason === "instance_suspended" ||
                (!error.reason && error.message === "Instance is suspended"))
        ) {
            return "suspended";
        }
        throw error;
    }
}

export function InstanceDetails({ id, admin }: { id: string; admin: boolean }) {
    const base =
        (admin ? "/instances/" : "/me/instances/") + encodeURIComponent(id);
    const info = usePolledApiData(
        base,
        instanceRefreshSeconds * 1000,
        true,
        loadInstance,
    );
    const row = info.data === "suspended" ? null : info.data;
    const suspended = info.data === "suspended" || (!admin && !!row?.suspended);
    const can = useInstanceAccess(admin, row?.permissions);
    const [advanced, setAdvanced] = useAdvancedInstanceControls();
    const indicatorId = useId();
    const [selected, setSelected] = useState("Overview");
    const [dialog, setDialog] = useState<InstanceDialog>("");
    const { access } = useAuth();
    const { pending, run } = usePower(id, base);
    const busy = !!pending;
    const active =
        !!row && !suspended && !info.error && (admin || !row.maintenance);
    const telemetry = useInstanceTelemetry(base, active, can);
    const {
        status,
        stats,
        details,
        reading,
        live,
        missing,
        state,
        running,
        creating,
    } = telemetry;
    const canForceStop =
        active &&
        can(Permission.InstancesForceStop) &&
        !creating &&
        !missing &&
        state !== "stopped";
    const refresh = () => {
        void info.refresh();
        void status.refresh();
        void stats.refresh();
        void details.refresh();
    };
    const previousAction = useRef(pending);
    useEffect(() => {
        if (previousAction.current && !pending) refresh();
        previousAction.current = pending;
    }, [pending, info.refresh, status.refresh, stats.refresh, details.refresh]);
    useEffect(() => {
        if (
            suspended ||
            (!admin && row?.maintenance && dialog !== "move") ||
            (dialog === "force-stop" && !canForceStop)
        )
            setDialog("");
    }, [admin, suspended, row?.maintenance, dialog, canForceStop]);
    useEffect(() => {
        // Status polls more frequently than the instance summary.
        if (status.error) void info.refresh();
    }, [status.error, info.refresh]);

    const adminLink =
        !admin &&
        hasPermission(access, Permission.AdminAccess) &&
        hasPermission(access, Permission.InstancesView)
            ? "/admin/instances/" + encodeURIComponent(id)
            : undefined;
    if (info.error)
        return <ErrorNotice message={info.error} retry={info.refresh} />;
    if (suspended) {
        return (
            <div data-vp="instance" className="guest instance-detail">
                <InstanceUnavailable
                    refreshSeconds={instanceRefreshSeconds}
                    suspended
                    refreshing={info.refreshing}
                    refresh={info.refresh}
                    back={admin ? "/admin/instances" : "/"}
                    adminLink={adminLink}
                />
            </div>
        );
    }
    if (!row) return <Skeleton />;
    const context = { base, row, can, advanced, refresh };
    const traffic = advanced ? reading?.network : undefined;
    const tabs = ["Overview"];
    if (
        [
            Permission.InstancesMenusUse,
            Permission.InstancesMenusManage,
            Permission.InstancesAppMenusUse,
            Permission.InstancesAppMenusManage,
        ].some(can)
    )
        tabs.push("Menus");
    if (
        can(Permission.InstancesAppsView) ||
        (advanced && can(Permission.InstancesAgentView))
    )
        tabs.push("Applications");
    if (can(Permission.InstancesFilesRead)) tabs.push("Files");
    if (can(Permission.InstancesBackupsView)) tabs.push("Backups");
    if (can(Permission.InstancesNetworking) || traffic) tabs.push("Networking");
    if (
        advanced &&
        (can(Permission.InstancesExec) ||
            can(Permission.InstancesTerminal) ||
            can(Permission.InstancesLogs))
    )
        tabs.push("Console");
    if (
        can(Permission.InstancesProvisioning) ||
        can(Permission.InstancesReinstall)
    )
        tabs.push("Provisioning");
    const tab = tabs.includes(selected) ? selected : "Overview";

    const back = admin
        ? "/admin/instances"
        : row.workspace_id
          ? "/workspaces/" + row.workspace_id
          : "/";
    const switchLink =
        admin && row.admin?.can_view_workspace
            ? "/instances/" + encodeURIComponent(id)
            : adminLink;
    let suspensionAction: InstanceActions["suspensionAction"] = null;
    if (admin) {
        if (row.suspended && can(Permission.InstancesUnsuspend))
            suspensionAction = "unsuspend";
        if (!row.suspended && can(Permission.InstancesSuspend))
            suspensionAction = "suspend";
    }
    const actions: InstanceActions = {
        active,
        canForceStop,
        pending,
        run,
        back,
        refreshSummary: info.refresh,
        canRename: active && can(Permission.InstancesRename),
        suspensionAction,
    };
    return (
        <div data-vp="instance" className="guest instance-detail">
            <InstanceHeader
                context={context}
                actions={actions}
                admin={admin}
                switchLink={switchLink}
                telemetry={telemetry}
                openDialog={setDialog}
                setAdvanced={setAdvanced}
            />
            {!active ? (
                <InstanceUnavailable
                    refreshSeconds={instanceRefreshSeconds}
                    refreshing={info.refreshing}
                    refresh={info.refresh}
                    back={back}
                />
            ) : (
                <>
                    {admin && row.suspended && running && !busy && (
                        <ErrorNotice
                            message={
                                live?.ephemeral
                                    ? "Customer access is suspended. This instance is still running because stopping an ephemeral instance deletes it."
                                    : "Customer access is suspended, but the instance is still running."
                            }
                        />
                    )}
                    {status.error && (
                        <ErrorNotice
                            message={status.error}
                            retry={status.refresh}
                        />
                    )}
                    {status.data?.status === "failed" && (
                        <ErrorNotice message="Creation failed. Check networking and guest details before retrying." />
                    )}
                    {missing && (
                        <ErrorNotice message="vNode has a record for this instance, but Incus has no matching guest." />
                    )}
                    <Tabs.Root
                        key={row.permissions ?? "admin"}
                        value={tab}
                        onValueChange={setSelected}
                    >
                        <MotionTabList
                            layoutScroll
                            className="guest-tabs sliding-tabs"
                            aria-label="Instance sections"
                        >
                            {tabs.map((name) => {
                                const Icon = tabIcons[name];
                                return (
                                    <Tabs.Trigger key={name} value={name}>
                                        {tab === name && (
                                            <NavigationIndicator
                                                layoutId={indicatorId}
                                                className="tab-indicator"
                                            />
                                        )}
                                        <Icon size={16} />
                                        {name === "Console"
                                            ? "Shell & logs"
                                            : name}
                                    </Tabs.Trigger>
                                );
                            })}
                        </MotionTabList>
                        <Tabs.Content
                            value="Overview"
                            className="guest-stack guest-overview"
                        >
                            <InstanceOverview
                                context={context}
                                admin={admin}
                                telemetry={telemetry}
                                busy={busy}
                                selectTab={setSelected}
                                openDialog={setDialog}
                            />
                        </Tabs.Content>
                        <Tabs.Content
                            className="guest-stack"
                            value="Networking"
                        >
                            {can(Permission.InstancesNetworking) && (
                                <Networking {...context} />
                            )}
                            {traffic && (
                                <details className="guest-json">
                                    <summary>Traffic by interface</summary>
                                    <Interfaces network={traffic} />
                                </details>
                            )}
                        </Tabs.Content>
                        <Tabs.Content className="guest-stack" value="Menus">
                            {tab === "Menus" && (
                                <Menus key={base} {...context} />
                            )}
                        </Tabs.Content>
                        <Tabs.Content
                            className="guest-stack"
                            value="Applications"
                        >
                            <Applications {...context} />
                        </Tabs.Content>
                        <Tabs.Content className="guest-stack" value="Console">
                            <Console {...context} />
                        </Tabs.Content>
                        <Tabs.Content className="guest-stack" value="Backups">
                            {can(Permission.InstancesBackupsView) &&
                                tab === "Backups" && (
                                    <Backups
                                        key={base}
                                        {...context}
                                        offline={
                                            creating ||
                                            missing ||
                                            state === "stopped" ||
                                            state === "frozen"
                                        }
                                    />
                                )}
                        </Tabs.Content>
                        <Tabs.Content className="guest-stack" value="Files">
                            <Files {...context} />
                        </Tabs.Content>
                        <Tabs.Content
                            className="guest-stack"
                            value="Provisioning"
                        >
                            <Provisioning {...context} />
                        </Tabs.Content>
                    </Tabs.Root>
                </>
            )}
            <InstanceDialogs
                context={context}
                actions={actions}
                dialog={dialog}
                ephemeral={live?.ephemeral}
                close={() => setDialog("")}
            />
        </div>
    );
}
