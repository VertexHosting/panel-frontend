"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "motion/react";
import { Tabs } from "radix-ui";
import { MotionTabList, NavigationIndicator } from "../navigation-indicator";
import {
    ArrowLeft,
    ArrowLeftRight,
    Ellipsis,
    FolderInput,
    LayoutDashboard,
    Blocks,
    SlidersHorizontal,
    FolderClosed,
    Network,
    Terminal,
    Trash2,
    PackageOpen,
    Pencil,
    RefreshCw,
    ServerCog,
    type LucideIcon,
} from "lucide-react";
import { canFavorite, FavoriteButton } from "./favorite";
import { PowerButtons } from "./power-buttons";
import { usePower } from "./power";
import { Assignment, MoveInstance } from "./assignment";
import { ADMIN_ACCESS, allowed, useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { describe } from "@/lib/workspaces";
import { useTelemetry, duration, type Guests } from "@/lib/node-telemetry";
import {
    type Instance,
    type GuestContext,
    assignedTo,
    field,
    useAdvanced,
    useInstanceAccess,
} from "@/lib/instances";
import { ErrorNotice, Skeleton, Confirm } from "../common";
import { ResourceUsage } from "./resources";
import { Interfaces } from "../node-report";
import { Button } from "../ui/button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { BlueprintInput, useBlueprint } from "./blueprint";
import { Form, InstanceName, JsonDetails, Limits } from "./forms";
import { ConnectionAddresses } from "./allocations";
import { Networking } from "./network";
import { Files } from "./files";
import { Applications, PrimaryConsole } from "./applications";
import { toast } from "sonner";
import { Menus } from "./menus";
import { useMenuImport } from "./menus/import";
import { Console } from "./console";
import "../node-monitor.css";
import "./instances.css";

const instanceRefreshSeconds = 15;

const tabIcons: Record<string, LucideIcon> = {
    Overview: LayoutDashboard,
    Menus: SlidersHorizontal,
    Applications: Blocks,
    Files: FolderClosed,
    Networking: Network,
    Console: Terminal,
    Provisioning: PackageOpen,
};

type Sample = { instance: Guests["instances"][string] };
type Details = {
    instance: null | {
        status: string;
        type: string;
        architecture: string;
        description: string;
    };
    incus_name: string;
    status: string;
};
type Installation = {
    menu_import?: "pending" | "applied" | "skipped";
    state: string;
    stage: string;
    output: string;
    message?: string;
    truncated: boolean;
    blueprint: { identifier: string; version: string };
};

export function InstancePage({ id, admin }: { id: string; admin: boolean }) {
    const base =
        (admin ? "/instances/" : "/me/instances/") + encodeURIComponent(id);
    const info = useTelemetry<Instance>(
        base,
        instanceRefreshSeconds * 1000,
        true,
    );
    const can = useInstanceAccess(admin, info.data?.permissions);
    const [advanced, setAdvanced] = useAdvanced();
    const indicatorId = useId();
    const [selected, setSelected] = useState("Overview");
    const [dialog, setDialog] = useState("");
    const { access } = useAuth();
    const { pending, run } = usePower(id, base);
    const busy = !!pending;
    const router = useRouter();
    const row = info.data;
    const active = !!row && !info.error && (admin || !row.maintenance);
    const status = useTelemetry<{ status: string }>(
        active ? base + "/status" : null,
        4000,
        true,
    );
    const stats = useTelemetry<Sample>(
        active && can(137) ? base + "/stats" : null,
        4000,
        true,
    );
    const details = useTelemetry<Details>(
        active && can(120) ? base + "/details" : null,
        12000,
        true,
    );
    const reading = active && can(137) ? stats.data?.instance : undefined;
    const live = active && can(120) ? details.data?.instance : undefined;
    const missing =
        details.data?.instance === null && details.data.status !== "creating";
    const power = missing ? null : (live?.status ?? reading?.status);
    const running = power?.toLowerCase() === "running";
    const creating = status.data?.status === "creating";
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
        if (!admin && row?.maintenance && dialog !== "move") setDialog("");
    }, [admin, row?.maintenance, dialog]);

    if (info.error)
        return <ErrorNotice message={info.error} retry={info.refresh} />;
    if (!row) return <Skeleton />;
    const context = { base, row, can, advanced, refresh };
    const traffic = advanced ? reading?.network : undefined;
    const tabs = [
        "Overview",
        ...([140, 141, 142, 143].some(can) ? ["Menus"] : []),
        ...(can(128) || (advanced && can(126)) ? ["Applications"] : []),
        ...(can(132) ? ["Files"] : []),
        ...(can(134) || traffic ? ["Networking"] : []),
        ...(advanced && (can(123) || can(124) || can(125)) ? ["Console"] : []),
        ...(can(121) || can(122) ? ["Provisioning"] : []),
    ];
    const tab = tabs.includes(selected) ? selected : "Overview";
    const consoleVisible =
        active && !creating && !missing && can(128) && (can(131) || can(130));
    const showAddress = active && !creating && !missing && can(134);
    const back = admin
        ? "/admin/instances"
        : row.workspace_id
          ? "/workspaces/" + row.workspace_id
          : "/";
    const label = creating
        ? "Creating"
        : missing
          ? "Missing in Incus"
          : (power ??
            (status.data?.status === "failed"
                ? "Creation failed"
                : !can(137) && !can(120)
                  ? "Power state hidden"
                  : "Awaiting readings"));
    const canSwitch = admin
        ? row.admin?.can_view_workspace
        : allowed(access, ADMIN_ACCESS) && allowed(access, 112);
    const canRename = active && can(139);
    const canMove = !admin && row.can_move;
    const canDelete = active && can(116);
    const canForget = active && can(138) && !!status.error;
    const showAdvanced =
        active && [120, 123, 124, 125, 126, 128, 130, 133, 137].some(can);
    const hasOptions = canRename || canMove || showAdvanced;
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
        <div data-vp="instance" className="guest instance-detail">
            <header data-vp="instance-header" className="instance-header">
                <div className="instance-identity">
                    <div className="guest-tools">
                        <h1 data-vp="instance-name">{row.name}</h1>
                        {canFavorite(row) && (
                            <FavoriteButton
                                key={row.id}
                                instance={row}
                                onSaved={info.refresh}
                            />
                        )}
                        {canSwitch && (
                            <Link
                                className="instance-view-link"
                                href={
                                    (admin
                                        ? "/instances/"
                                        : "/admin/instances/") +
                                    encodeURIComponent(id)
                                }
                            >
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
                            {row.maintenance ? "Maintenance" : label}
                        </span>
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
                    {active && (can(117) || can(118)) && (
                        <PowerButtons
                            groupLabel="Instance"
                            target="instance"
                            state={power ?? undefined}
                            pending={pending}
                            disabled={creating || missing}
                            canStart={can(117)}
                            canStop={can(118)}
                            onAction={(action) => {
                                if (action === "start")
                                    void run(action, row.name);
                                else setDialog(action);
                            }}
                        />
                    )}
                    {(hasOptions || canDelete || canForget) && (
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
                                        onSelect={() => setDialog("rename")}
                                    >
                                        <Pencil /> Rename instance
                                    </DropdownMenuItem>
                                )}
                                {canMove && (
                                    <DropdownMenuItem
                                        className="menu-item"
                                        onSelect={() => setDialog("move")}
                                    >
                                        <FolderInput /> Move instance
                                    </DropdownMenuItem>
                                )}
                                {showAdvanced && (
                                    <DropdownMenuCheckboxItem
                                        className="menu-item advanced-option"
                                        checked={advanced}
                                        onCheckedChange={setAdvanced}
                                        onSelect={(event) =>
                                            event.preventDefault()
                                        }
                                    >
                                        Advanced features
                                    </DropdownMenuCheckboxItem>
                                )}
                                {hasOptions && (canDelete || canForget) && (
                                    <DropdownMenuSeparator className="menu-separator" />
                                )}
                                {canForget && (
                                    <DropdownMenuItem
                                        className="menu-item"
                                        onSelect={() => setDialog("forget")}
                                    >
                                        <ServerCog /> Remove stale registration
                                    </DropdownMenuItem>
                                )}
                                {canDelete && (
                                    <DropdownMenuItem
                                        variant="destructive"
                                        className="menu-item instance-delete"
                                        disabled={busy || running || creating}
                                        onSelect={() => setDialog("delete")}
                                    >
                                        <Trash2 />
                                        <span>
                                            Delete instance
                                            {running && (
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
            {!active ? (
                <section
                    data-vp="instance-maintenance"
                    className="guest-card instance-maintenance"
                    aria-labelledby="maintenance-title"
                >
                    <div className="maintenance-icon" aria-hidden="true">
                        <ServerCog size={32} strokeWidth={1.6} />
                    </div>
                    <div role="status">
                        <h2 id="maintenance-title">
                            Host maintenance in progress
                        </h2>
                        <p>
                            Instance controls are temporarily unavailable. This
                            page checks every {instanceRefreshSeconds} seconds
                            and reopens automatically when maintenance ends.
                        </p>
                    </div>
                    <div className="maintenance-actions">
                        <Button
                            onClick={info.refresh}
                            disabled={info.refreshing}
                            aria-busy={info.refreshing}
                        >
                            <RefreshCw
                                className={info.refreshing ? "spin" : ""}
                            />
                            Check again
                        </Button>
                        <Link className="button secondary" href={back}>
                            <ArrowLeft size={16} />
                            {row.workspace_id
                                ? "Back to workspace"
                                : "Back to overview"}
                        </Link>
                    </div>
                </section>
            ) : (
                <>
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
                            {can(137) && stats.error && (
                                <ErrorNotice
                                    message={stats.error}
                                    retry={stats.refresh}
                                />
                            )}
                            {details.error && (
                                <ErrorNotice
                                    message={details.error}
                                    retry={details.refresh}
                                />
                            )}
                            <div className="overview-layout">
                                {consoleVisible && (
                                    <PrimaryConsole
                                        base={base}
                                        canControl={can(130)}
                                        canStream={can(131)}
                                        instanceBusy={busy}
                                        open={() => setSelected("Applications")}
                                        stopped={
                                            power?.toLowerCase() ===
                                                "stopped" ||
                                            power?.toLowerCase() === "frozen"
                                        }
                                    />
                                )}
                                {(can(137) || showAddress) && (
                                    <div className="guest-card overview-sidebar">
                                        {showAddress && (
                                            <ConnectionAddresses
                                                base={base}
                                                open={() =>
                                                    setSelected("Networking")
                                                }
                                            />
                                        )}
                                        {can(137) && (
                                            <ResourceUsage reading={reading} />
                                        )}
                                    </div>
                                )}
                            </div>
                            {!admin &&
                                row.workspace_id &&
                                !row.can_move &&
                                row.permissions && (
                                    <section className="guest-card">
                                        <strong>Your access</strong>
                                        <p className="muted">
                                            {describe(row.permissions)}
                                        </p>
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
                                        {can(115) && (
                                            <Button
                                                className="secondary"
                                                onClick={() =>
                                                    setDialog("owner")
                                                }
                                            >
                                                Change access
                                            </Button>
                                        )}
                                    </div>
                                    <div className="guest-bar">
                                        <div>
                                            <small>vNode</small>
                                            {can(80) ? (
                                                <Link
                                                    href={
                                                        "/admin/vnodes/" +
                                                        row.admin.vnode_id
                                                    }
                                                >
                                                    {row.admin.label}
                                                </Link>
                                            ) : (
                                                row.admin.label
                                            )}
                                        </div>
                                        {can(119) && (
                                            <Button
                                                className="secondary"
                                                onClick={() =>
                                                    setDialog("resize")
                                                }
                                            >
                                                Edit limits
                                            </Button>
                                        )}
                                    </div>
                                </section>
                            )}
                            {advanced && details.data && (
                                <JsonDetails
                                    title="Incus configuration"
                                    data={details.data}
                                />
                            )}
                            {can(137) && advanced && reading?.disk_io && (
                                <JsonDetails
                                    title="Disk I/O"
                                    data={reading.disk_io}
                                />
                            )}
                        </Tabs.Content>
                        <Tabs.Content
                            className="guest-stack"
                            value="Networking"
                        >
                            {can(134) && <Networking {...context} />}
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
            <AnimatePresence>
                {dialog === "rename" && canRename && (
                    <Form
                        title="Rename instance"
                        icon={Pencil}
                        description="Everyone with access will see the new name. The hostname and connection addresses stay the same."
                        action="Rename"
                        onClose={() => setDialog("")}
                        submit={async (data) => {
                            const name = field(data, "name");
                            if (name === row.name) return;
                            await api(base + "/name", "PUT", { name });
                            await info.refresh();
                        }}
                    >
                        <InstanceName value={row.name} />
                    </Form>
                )}
                {dialog === "move" && row.can_move && (
                    <MoveInstance {...context} onClose={() => setDialog("")} />
                )}
                {dialog === "owner" && (
                    <Assignment {...context} onClose={() => setDialog("")} />
                )}
                {dialog === "resize" && (
                    <Form
                        title="Edit limits"
                        action="Apply limits"
                        onClose={() => setDialog("")}
                        submit={async (form) => {
                            const patch = Object.fromEntries(
                                ["cpu", "memory_mib", "disk_mib"]
                                    .filter((k) => field(form, k))
                                    .map((k) => [k, Number(form.get(k))]),
                            );
                            if (!Object.keys(patch).length)
                                throw new Error("Enter at least one limit.");
                            await api(base + "/resources", "PATCH", patch);
                            refresh();
                        }}
                    >
                        <Limits />
                        <small>
                            Enter absolute limits. Disk can only grow. Lowering
                            memory can stop processes. Changing CPU replaces
                            pinning.
                        </small>
                    </Form>
                )}
                {(dialog === "stop" || dialog === "restart") && (
                    <Confirm
                        title={
                            dialog === "restart"
                                ? "Restart instance?"
                                : "Stop instance?"
                        }
                        action={dialog === "restart" ? "Restart" : "Stop"}
                        description="Active connections and running processes will be interrupted."
                        onClose={() => setDialog("")}
                        onConfirm={() => {
                            void run(
                                dialog === "restart" ? "restart" : "stop",
                                row.name,
                            );
                        }}
                    />
                )}
                {(dialog === "delete" || dialog === "forget") && (
                    <Confirm
                        title={
                            dialog === "delete"
                                ? "Delete instance?"
                                : "Remove registration?"
                        }
                        action={
                            dialog === "delete"
                                ? "Delete permanently"
                                : "Remove"
                        }
                        confirmation={row.name}
                        description={
                            dialog === "delete"
                                ? "This destroys the guest, its files and network allocations."
                                : "Remove panel access only if vNode confirms the record is missing."
                        }
                        onClose={() => setDialog("")}
                        onConfirm={async () => {
                            await api(
                                base +
                                    (dialog === "delete"
                                        ? ""
                                        : "/registration"),
                                "DELETE",
                            );
                            router.replace(back);
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

function Provisioning({ base, can, row }: GuestContext) {
    const [open, setOpen] = useState(false);
    const status = useTelemetry<Installation>(
        can(121) ? base + "/provisioning" : null,
        3500,
        can(121),
    );
    const data = status.data;
    return (
        <section className="guest-card">
            <div className="guest-bar">
                <h2>
                    {data
                        ? data.blueprint.identifier +
                          " · " +
                          data.blueprint.version
                        : "Blueprint"}
                </h2>
                {can(122) && (
                    <Button
                        className="secondary"
                        disabled={["queued", "running"].includes(
                            data?.state ?? "",
                        )}
                        onClick={() => setOpen(true)}
                    >
                        Reinstall
                    </Button>
                )}
            </div>
            {status.error && (
                <p className="muted">
                    {status.error.includes("could not find")
                        ? "No blueprint configured"
                        : status.error}
                </p>
            )}
            {data && (
                <>
                    <strong>
                        {data.state} · {data.stage}
                    </strong>
                    {data.message && <p>{data.message}</p>}
                    {data.menu_import && (
                        <p role="status">
                            {data.menu_import === "pending"
                                ? "Waiting for a successful install before updating menus."
                                : data.menu_import === "applied"
                                  ? "Blueprint menus imported."
                                  : "Existing menus were kept. You can import the blueprint from Menus after setup."}
                        </p>
                    )}
                    {data.truncated && <small>Showing recent output</small>}
                    <pre>{data.output}</pre>
                </>
            )}
            <AnimatePresence>
                {open && (
                    <Reinstall
                        can={can}
                        base={base}
                        name={row.name}
                        onClose={() => setOpen(false)}
                        refresh={() => void status.refresh()}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}

function Reinstall({
    can,
    base,
    name,
    onClose,
    refresh,
}: {
    can: GuestContext["can"];
    base: string;
    name: string;
    onClose: () => void;
    refresh: () => void;
}) {
    const blueprint = useBlueprint(
        undefined,
        base.startsWith("/me/") ? base + "/blueprints/inspect" : undefined,
    );
    const menus = useMenuImport(base, can, blueprint.preview);
    return (
        <Form
            title="Reinstall in place"
            action="Run installer"
            wide
            disabled={blueprint.blocked || menus.blocked}
            confirmation={name}
            onClose={onClose}
            submit={async (form) => {
                const body = blueprint.payload(form);
                if (body instanceof FormData) menus.attach(body);
                const result = await api<{ menu_import?: string }>(
                    base + "/reinstall",
                    "POST",
                    body,
                );
                if (result?.menu_import === "skipped") {
                    toast.warning(
                        "Reinstall started, but menus couldn’t be queued. Import them from Menus after setup.",
                    );
                } else if (result?.menu_import === "pending") {
                    toast.success(
                        "Reinstall queued. Menus will update after it succeeds.",
                    );
                }
                refresh();
            }}
        >
            <p>
                This starts the guest, stops its managed app and runs the
                installer as root. The installer may change existing files.
            </p>
            <BlueprintInput state={blueprint} reinstall />
            {menus.review()}
        </Form>
    );
}
