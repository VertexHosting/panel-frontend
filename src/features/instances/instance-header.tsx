import Link from "next/link";
import {
    ArrowLeftRight,
    Ellipsis,
    FolderInput,
    LockKeyhole,
    LockKeyholeOpen,
    LoaderCircle,
    Trash2,
    Pencil,
    PowerOff,
    ServerCog,
} from "lucide-react";
import { Permission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { duration } from "@/features/vnodes/telemetry";
import { ExtensionSlot } from "@/features/extensions/slot";
import { canFavorite, FavoriteButton } from "./favorite";
import { PowerButtons } from "./power-buttons";
import type { InstancePanelProps } from "./instance";
import type { InstanceAction } from "./power";
import type { InstanceActions, InstanceDialog } from "./instance-dialogs";
import { powerLabel, type InstanceTelemetry } from "./instance-telemetry";

type HeaderProps = {
    context: InstancePanelProps;
    admin: boolean;
    switchLink?: string;
    telemetry: InstanceTelemetry;
    actions: InstanceActions;
    setAdvanced: (value: boolean) => void;
    openDialog: (dialog: InstanceDialog) => void;
};

const progressLabels: Partial<Record<InstanceAction, string>> = {
    "force-stop": "Forcing shutdown…",
    suspend: "Suspending…",
    unsuspend: "Restoring access…",
};

export function InstanceHeader({
    context,
    admin,
    switchLink,
    telemetry,
    actions,
    setAdvanced,
    openDialog,
}: HeaderProps) {
    const { row, can, advanced } = context;
    const { reading, live, status, power, running, creating, missing, state } =
        telemetry;
    const {
        active,
        canForceStop,
        canRename,
        suspensionAction,
        pending,
        run,
        back,
        refreshSummary,
    } = actions;
    const busy = !!pending;
    const needsStop = running || state === "frozen";
    const pendingLabel = pending ? progressLabels[pending] : undefined;
    const canMove = !admin && row.can_move;
    const canDelete = active && can(Permission.InstancesDelete);
    const canForget =
        active && can(Permission.InstancesForget) && !!status.error;
    const hasDangerActions = canForceStop || canDelete || canForget;
    const showAdvanced =
        active &&
        [
            Permission.InstancesDetails,
            Permission.InstancesExec,
            Permission.InstancesTerminal,
            Permission.InstancesLogs,
            Permission.InstancesAgentView,
            Permission.InstancesAppsView,
            Permission.InstancesAppsPower,
            Permission.InstancesFilesWrite,
            Permission.InstancesStats,
        ].some(can);
    const hasOptions =
        canRename || canMove || showAdvanced || !!suspensionAction;

    const meta = [
        live?.type ?? row.kind,
        advanced && live?.architecture,
        reading?.uptime_seconds != null && running
            ? duration(reading.uptime_seconds) + " up"
            : null,
    ]
        .filter(Boolean)
        .join(" · ");

    return (
        <header data-vp="instance-header" className="instance-header">
            <div className="instance-identity">
                <div className="guest-tools">
                    <h1 data-vp="instance-name">{row.name}</h1>
                    {canFavorite(row) && (
                        <FavoriteButton
                            key={row.id}
                            instance={row}
                            onSaved={refreshSummary}
                        />
                    )}
                    {switchLink && (
                        <Link className="instance-view-link" href={switchLink}>
                            <ArrowLeftRight size={14} />
                            {admin ? "View in workspace" : "View as admin"}
                        </Link>
                    )}
                </div>
                <div className="guest-tools muted">
                    <span
                        className="node-state"
                        data-status={
                            row.maintenance
                                ? "maintenance"
                                : running
                                  ? "online"
                                  : "stale"
                        }
                    >
                        {row.maintenance
                            ? "Maintenance"
                            : powerLabel(telemetry, can)}
                    </span>
                    {pendingLabel ? (
                        <span className="guest-tools" role="status">
                            <LoaderCircle className="spin" size={14} />
                            {pendingLabel}
                        </span>
                    ) : (
                        row.suspended && (
                            <span
                                className="node-state"
                                data-status="suspended"
                            >
                                Suspended
                            </span>
                        )
                    )}
                    {meta && <span>{meta}</span>}
                    {!admin && row.workspace_name && (
                        <Link href={back}>{row.workspace_name}</Link>
                    )}
                </div>
            </div>
            <div
                data-vp="instance-actions"
                className="guest-tools instance-actions"
            >
                {!admin && active && (
                    <ExtensionSlot slot="instance.actions" instance={row} />
                )}
                {active &&
                    (can(Permission.InstancesStart) ||
                        can(Permission.InstancesStop)) && (
                        <PowerButtons
                            groupLabel="Instance"
                            target="instance"
                            state={power ?? undefined}
                            pending={pending}
                            disabled={creating || missing}
                            canStart={
                                !row.suspended && can(Permission.InstancesStart)
                            }
                            canStop={can(Permission.InstancesStop)}
                            onAction={(action) => {
                                if (action === "start")
                                    void run(action, row.name);
                                else openDialog(action);
                            }}
                        />
                    )}
                {(hasOptions || hasDangerActions) && (
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <Button
                                className="icon-button"
                                aria-label="Instance options"
                                title="Instance options"
                            >
                                <Ellipsis />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            className="menu-content"
                            align="end"
                            sideOffset={6}
                        >
                            {canRename && (
                                <DropdownMenuItem
                                    className="menu-item"
                                    onSelect={() => openDialog("rename")}
                                >
                                    <Pencil /> Rename instance
                                </DropdownMenuItem>
                            )}
                            {canMove && (
                                <DropdownMenuItem
                                    className="menu-item"
                                    onSelect={() => openDialog("move")}
                                >
                                    <FolderInput /> Move instance
                                </DropdownMenuItem>
                            )}
                            {showAdvanced && (
                                <DropdownMenuCheckboxItem
                                    className="menu-item advanced-option"
                                    checked={advanced}
                                    onCheckedChange={setAdvanced}
                                    onSelect={(event) => event.preventDefault()}
                                >
                                    Advanced features
                                </DropdownMenuCheckboxItem>
                            )}
                            {suspensionAction && (
                                <DropdownMenuItem
                                    className="menu-item"
                                    disabled={busy}
                                    onSelect={() =>
                                        openDialog(suspensionAction)
                                    }
                                >
                                    {row.suspended ? (
                                        <LockKeyholeOpen />
                                    ) : (
                                        <LockKeyhole />
                                    )}
                                    {row.suspended
                                        ? "Unsuspend instance"
                                        : "Suspend instance"}
                                </DropdownMenuItem>
                            )}
                            {hasOptions && hasDangerActions && (
                                <DropdownMenuSeparator className="menu-separator" />
                            )}
                            {canForceStop && (
                                <DropdownMenuItem
                                    variant="destructive"
                                    className="menu-item instance-delete"
                                    disabled={busy}
                                    onSelect={() => openDialog("force-stop")}
                                >
                                    <PowerOff /> Force stop
                                </DropdownMenuItem>
                            )}
                            {canForget && (
                                <DropdownMenuItem
                                    className="menu-item"
                                    onSelect={() => openDialog("forget")}
                                >
                                    <ServerCog /> Remove stale registration
                                </DropdownMenuItem>
                            )}
                            {canDelete && (
                                <DropdownMenuItem
                                    variant="destructive"
                                    className="menu-item instance-delete"
                                    disabled={busy || needsStop || creating}
                                    onSelect={() => openDialog("delete")}
                                >
                                    <Trash2 />
                                    <span>
                                        Delete instance
                                        {needsStop && (
                                            <small>
                                                Stop the instance first
                                            </small>
                                        )}
                                    </span>
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    );
}
