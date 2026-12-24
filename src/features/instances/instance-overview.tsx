import Link from "next/link";
import { Permission } from "@/lib/permissions";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { JsonDetails } from "@/components/forms/form-fields";
import { describe } from "@/features/workspaces/workspace";
import { ExtensionSlot } from "@/features/extensions/slot";
import { ConnectionAddresses } from "@/features/instances/networking/allocations";
import { PrimaryConsole } from "@/features/instances/applications/primary-console";
import { type InstancePanelProps, assignedTo } from "./instance";
import { ResourceUsage } from "./resources";
import type { InstanceTelemetry } from "./instance-telemetry";
import type { InstanceDialog } from "./instance-dialogs";

type OverviewProps = {
    context: InstancePanelProps;
    admin: boolean;
    telemetry: InstanceTelemetry;
    busy: boolean;
    selectTab: (tab: string) => void;
    openDialog: (dialog: InstanceDialog) => void;
};

export function InstanceOverview({
    context,
    admin,
    telemetry,
    busy,
    selectTab,
    openDialog,
}: OverviewProps) {
    const { row, base, can, advanced } = context;
    const { reading, live, details, stats, creating, missing, state } =
        telemetry;
    const available = !creating && !missing;
    const consoleVisible =
        available &&
        can(Permission.InstancesAppsView) &&
        (can(Permission.InstancesAppsConsole) ||
            can(Permission.InstancesAppsPower));
    const showAddress = available && can(Permission.InstancesNetworking);

    return (
        <>
            {can(Permission.InstancesStats) && stats.error && (
                <ErrorNotice message={stats.error} retry={stats.refresh} />
            )}
            {details.error && (
                <ErrorNotice message={details.error} retry={details.refresh} />
            )}
            <div className="overview-layout">
                {consoleVisible && (
                    <PrimaryConsole
                        base={base}
                        canControl={can(Permission.InstancesAppsPower)}
                        canStream={can(Permission.InstancesAppsConsole)}
                        instanceBusy={busy}
                        open={() => selectTab("Applications")}
                        stopped={state === "stopped" || state === "frozen"}
                    />
                )}
                {(can(Permission.InstancesStats) || showAddress) && (
                    <div className="guest-card overview-sidebar">
                        {showAddress && (
                            <ConnectionAddresses
                                base={base}
                                open={() => selectTab("Networking")}
                            />
                        )}
                        {can(Permission.InstancesStats) && (
                            <ResourceUsage reading={reading} />
                        )}
                    </div>
                )}
            </div>
            {!admin && (
                <ExtensionSlot slot="instance.overview" instance={row} />
            )}
            {!admin && row.workspace_id && !row.can_move && row.permissions && (
                <section className="guest-card">
                    <strong>Your access</strong>
                    <p className="muted">{describe(row.permissions)}</p>
                </section>
            )}
            {live?.description && <p>{live.description}</p>}
            {row.admin && (
                <section className="guest-card">
                    <div className="guest-bar">
                        <div>
                            <small>Assigned to</small>
                            <strong>{assignedTo(row)}</strong>
                        </div>
                        {can(Permission.InstancesAssign) && (
                            <Button
                                className="secondary"
                                onClick={() => openDialog("owner")}
                            >
                                Change access
                            </Button>
                        )}
                    </div>
                    <div className="guest-bar">
                        <div>
                            <small>vNode</small>
                            {can(Permission.VNodesView) ? (
                                <Link
                                    href={"/admin/vnodes/" + row.admin.vnode_id}
                                >
                                    {row.admin.label}
                                </Link>
                            ) : (
                                row.admin.label
                            )}
                        </div>
                        {can(Permission.InstancesResources) && (
                            <Button
                                className="secondary"
                                onClick={() => openDialog("resize")}
                            >
                                Edit limits
                            </Button>
                        )}
                    </div>
                </section>
            )}
            {advanced && details.data && (
                <JsonDetails title="Incus configuration" data={details.data} />
            )}
            {can(Permission.InstancesStats) && advanced && reading?.disk_io && (
                <JsonDetails title="Disk I/O" data={reading.disk_io} />
            )}
        </>
    );
}
