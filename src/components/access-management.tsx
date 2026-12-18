"use client";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { Tabs, Popover } from "radix-ui";
import { Checkbox } from "./ui/checkbox";
import { useRef, useState } from "react";
import {
    Plus,
    Shield,
    ChevronRight,
    GripVertical,
    LockKeyhole,
    UserMinus,
} from "lucide-react";
import { api, displayName } from "@/lib/api";
import {
    MemberPicker,
    MemberSearchInput,
    initials,
    useMemberFilter,
} from "./member-search";
import { useAuth, allowed, canManageRole } from "@/lib/auth";
import { useData, date } from "@/lib/data";
import {
    PageHeader,
    Skeleton,
    ErrorNotice,
    Empty,
    Dialog,
    Confirm,
} from "./common";
import { ResourceForm } from "./resource-form";
type Role = {
    id: string;
    name: string;
    description: string | null;
    color_hex?: string | null;
    position: number;
    kind: string;
    permissions: string;
    instance_permissions: string;
};
type RoleMember = {
    user_id: string;
    username: string;
    name: string;
    assigned_at: string;
};
type Permission = {
    bit: number;
    name: string;
    description: string;
    available: boolean;
    instance_scoped: boolean;
};
type Event = {
    id: string;
    action: string;
    actor_id: string | null;
    created_at: string;
};
const actionLabels: Record<string, string> = {
    "panel_settings.updated": "Panel settings updated",
    "panel_settings.smtp_removed": "SMTP settings removed",
    "role.created": "Role created",
    "role.updated": "Role updated",
    "role.deleted": "Role deleted",
    "role.moved": "Role reordered",
    "role.assigned": "Role assigned",
    "role.revoked": "Role removed",
    "roles.initialized": "Roles initialized",
    "owner.granted": "Owner access granted",
    "owner.transferred": "Ownership transferred",
    "vnode.created": "vNode registered",
    "vnode.updated": "vNode updated",
    "vnode.deleted": "vNode removed",
    "vnode.endpoint_changed": "vNode endpoint changed",
    "vnode.maintenance_changed": "vNode maintenance changed",
    "vnode.credentials_rotated": "vNode API key replaced",
    "vnode.credentials_rewrapped": "vNode API key re-encrypted",
    "location.created": "vNode location created",
    "location.updated": "vNode location updated",
    "location.deleted": "vNode location deleted",
};
function human(value: string) {
    return value
        .split(/[._-]/)
        .map((part, i) =>
            i === 0 ? part[0].toUpperCase() + part.slice(1) : part,
        )
        .join(" ")
        .replace(/\bVnodes\b|\bvnodes\b/g, "vNodes")
        .replace(/\bVnode\b|\bvnode\b/g, "vNode");
}
function PermissionList({
    catalog,
    search,
    everyone,
    editable,
    mask,
    instanceMask,
    setMask,
    setInstanceMask,
}: {
    catalog: Permission[];
    search: string;
    everyone: boolean;
    editable: boolean;
    mask: bigint;
    instanceMask: bigint;
    setMask: (value: bigint) => void;
    setInstanceMask: (value: bigint) => void;
}) {
    const { access } = useAuth();
    const instanceLimit = BigInt(access.effective_instance_permissions ?? "0");
    const query = search.trim().toLowerCase();
    const matches = catalog.filter(
        ({ available, name, description }) =>
            available &&
            [name, human(name), description].some((text) =>
                text.toLowerCase().includes(query),
            ),
    );
    const enabled = matches.filter(
        ({ bit }) => ((mask | instanceMask) & (1n << BigInt(bit))) !== 0n,
    );
    const groups = new Map<string, Permission[]>();
    for (const permission of matches) {
        const group = permission.name.split(".")[0];
        const rows = groups.get(group) ?? [];
        rows.push(permission);
        groups.set(group, rows);
    }

    function row(permission: Permission) {
        const bit = 1n << BigInt(permission.bit);
        const instances = permission.name.startsWith("instances.");
        const name = human(permission.name.replace(/^instances\./, ""));
        const label = (
            <span>
                <strong>{name}</strong>
                <small>{permission.description}</small>
            </span>
        );
        const panel = (
            <Checkbox
                aria-label={instances ? name + " · All instances" : name}
                checked={(mask & bit) !== 0n}
                disabled={
                    !editable ||
                    !allowed(access, permission.bit) ||
                    (everyone && permission.bit === 0)
                }
                onCheckedChange={(checked) =>
                    setMask(checked === true ? mask | bit : mask & ~bit)
                }
            />
        );
        if (!instances) {
            return (
                <Label key={permission.bit} className="permission-row">
                    {panel}
                    {label}
                </Label>
            );
        }

        return (
            <div
                key={permission.bit}
                className="permission-row permission-scopes"
            >
                {label}
                {permission.instance_scoped ? (
                    <Label>
                        <Checkbox
                            aria-label={name + " · Own and shared instances"}
                            checked={(instanceMask & bit) !== 0n}
                            disabled={!editable || (instanceLimit & bit) === 0n}
                            onCheckedChange={(checked) =>
                                setInstanceMask(
                                    checked === true
                                        ? instanceMask | bit
                                        : instanceMask & ~bit,
                                )
                            }
                        />
                    </Label>
                ) : (
                    <span title="Admin only" aria-label="Admin only">
                        —
                    </span>
                )}
                <Label>{panel}</Label>
            </div>
        );
    }

    if (!catalog.length)
        return (
            <p className="muted">
                Permission details are unavailable. Close this dialog and
                refresh the page to try again.
            </p>
        );
    if (!matches.length)
        return <p className="muted">No matching permissions.</p>;
    return (
        <>
            <p className="muted permission-count">
                {matches.length} permissions · {enabled.length} enabled
            </p>
            <div className="permission-list">
                {Array.from(groups, ([group, permissions]) => (
                    <div key={group}>
                        {group === "instances" ? (
                            <>
                                <p className="permission-scope-note">
                                    Enable View in each scope you use. Workspace
                                    members also need a matching workspace
                                    grant. Access to all instances requires
                                    admin panel access.
                                </p>
                                <h3 className="permission-category permission-scopes">
                                    Instances
                                    <span>Own &amp; shared</span>
                                    <span>All instances</span>
                                </h3>
                            </>
                        ) : (
                            <h3 className="permission-category">
                                {human(group)}
                            </h3>
                        )}
                        {permissions.map(row)}
                    </div>
                ))}
            </div>
        </>
    );
}

export function AccessManagement({ kind }: { kind: "roles" | "audit" }) {
    const { access, refresh: refreshAccess } = useAuth();
    const can = (bit: number) => allowed(access, bit);
    const [cursor, setCursor] = useState("");
    const roles = useData<Role[]>(
        kind === "roles" && can(16) ? "/roles" : null,
    );
    const catalog = useData<Permission[]>(
        kind === "roles" && can(10) ? "/permissions" : null,
    );
    const audit = useData<{ events: Event[]; next_cursor: string | null }>(
        kind === "audit" && can(96)
            ? `/access/audit-log?limit=50${cursor ? `&before=${cursor}` : ""}`
            : null,
    );
    const [selected, setSelected] = useState<Role | null>(null);
    const [creating, setCreating] = useState(false);
    const [deleting, setDeleting] = useState<Role | null>(null);
    const [reordering, setReordering] = useState(false);
    const [dropTarget, setDropTarget] = useState<string | null>(null);
    const drag = useRef<{ role: Role; target: Role | null } | null>(null);
    const movable = (role: Role) =>
        can(21) && role.kind === "custom" && canManageRole(access, role);
    async function moveRole(role: Role, target: Role) {
        if (
            reordering ||
            role.id === target.id ||
            !movable(role) ||
            !movable(target)
        )
            return;
        setReordering(true);
        try {
            await api(`/roles/${role.id}/position`, "PATCH", {
                position: target.position,
            });
            await Promise.all([roles.refresh(), refreshAccess()]);
            toast.success("Role order updated.");
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setReordering(false);
        }
    }
    const refresh = () => {
        void roles.refresh();
        void refreshAccess();
    };
    if (!can(kind === "roles" ? 16 : 96))
        return (
            <ErrorNotice message="You don’t have permission to view this page." />
        );
    if (kind === "audit")
        return (
            <>
                <PageHeader
                    title="Audit logs"
                    description="Recorded changes to platform access and infrastructure."
                />
                {audit.loading ? (
                    <Skeleton />
                ) : audit.error ? (
                    <ErrorNotice message={audit.error} retry={audit.refresh} />
                ) : audit.data?.events.length ? (
                    <div className="audit-list">
                        {audit.data.events.map((event) => (
                            <div className="audit-row" key={event.id}>
                                <Shield size={17} />
                                <div>
                                    <strong>
                                        {actionLabels[event.action] ??
                                            human(event.action)}
                                    </strong>
                                    <small>
                                        {" "}
                                        {event.actor_id
                                            ? `Account ${event.actor_id}`
                                            : "System"}
                                    </small>
                                </div>
                                <time>{date(event.created_at)}</time>
                            </div>
                        ))}
                    </div>
                ) : (
                    <Empty
                        title="No activity recorded"
                        description="Access and infrastructure changes will appear here."
                    />
                )}
                <div className="pagination">
                    {cursor && (
                        <Button
                            className="secondary"
                            onClick={() => setCursor("")}
                        >
                            Back to latest
                        </Button>
                    )}
                    {audit.data?.next_cursor && (
                        <Button
                            className="secondary"
                            onClick={() => setCursor(audit.data!.next_cursor!)}
                        >
                            Older events
                        </Button>
                    )}
                </div>
            </>
        );
    return (
        <>
            <PageHeader
                title="Roles and permissions"
                description="Drag roles to change their hierarchy. Higher roles have more authority."
                actions={
                    can(17) ? (
                        <Button onClick={() => setCreating(true)}>
                            <Plus size={16} />
                            New role
                        </Button>
                    ) : undefined
                }
            />
            {roles.loading ? (
                <Skeleton />
            ) : roles.error ? (
                <ErrorNotice message={roles.error} retry={roles.refresh} />
            ) : (
                <>
                    <div className="system-role-list">
                        {roles.data
                            ?.filter((role) => role.kind !== "custom")
                            .sort((a, b) =>
                                a.kind === "everyone"
                                    ? -1
                                    : b.kind === "everyone"
                                      ? 1
                                      : 0,
                            )
                            .map((role) => (
                                <Button
                                    className="system-role-card"
                                    key={role.id}
                                    onClick={() => setSelected(role)}
                                >
                                    {role.kind === "everyone" ? (
                                        <Shield size={20} />
                                    ) : (
                                        <LockKeyhole size={20} />
                                    )}
                                    <span>
                                        <strong>
                                            {role.kind === "everyone"
                                                ? "Default permissions"
                                                : role.name}
                                        </strong>
                                        <small>
                                            {role.kind === "everyone"
                                                ? "Base access for every account"
                                                : "Protected system role · full access"}
                                        </small>
                                    </span>
                                    <ChevronRight size={16} />
                                </Button>
                            ))}
                    </div>
                    <h2 className="custom-roles-title">Roles</h2>
                    <div className="resource-list">
                        {roles.data
                            ?.filter((role) => role.kind === "custom")
                            .map((role) => (
                                <div
                                    className={`resource-row role-reorder-row ${dropTarget === role.id ? "role-drop-target" : ""}`}
                                    key={role.id}
                                    data-role-id={role.id}
                                >
                                    {movable(role) ? (
                                        <Button
                                            className="icon-button role-drag-handle"
                                            disabled={reordering}
                                            aria-label={`Reorder ${role.name}`}
                                            title="Drag to reorder · arrow keys to move"
                                            onPointerDown={(event) => {
                                                if (event.button !== 0) return;
                                                event.preventDefault();
                                                event.currentTarget.focus();
                                                event.currentTarget.setPointerCapture(
                                                    event.pointerId,
                                                );
                                                drag.current = {
                                                    role,
                                                    target: null,
                                                };
                                            }}
                                            onPointerMove={(event) => {
                                                if (!drag.current) return;
                                                const id = document
                                                    .elementFromPoint(
                                                        event.clientX,
                                                        event.clientY,
                                                    )
                                                    ?.closest("[data-role-id]")
                                                    ?.getAttribute(
                                                        "data-role-id",
                                                    );
                                                const target = roles.data?.find(
                                                    (item) => item.id === id,
                                                );
                                                drag.current.target =
                                                    target && movable(target)
                                                        ? target
                                                        : null;
                                                setDropTarget(
                                                    drag.current.target?.id ??
                                                        null,
                                                );
                                            }}
                                            onPointerCancel={() => {
                                                drag.current = null;
                                                setDropTarget(null);
                                            }}
                                            onPointerUp={() => {
                                                const current = drag.current;
                                                drag.current = null;
                                                setDropTarget(null);
                                                if (current?.target)
                                                    void moveRole(
                                                        current.role,
                                                        current.target,
                                                    );
                                            }}
                                            onKeyDown={(event) => {
                                                if (
                                                    event.key !== "ArrowUp" &&
                                                    event.key !== "ArrowDown"
                                                )
                                                    return;
                                                event.preventDefault();
                                                const ordered =
                                                    roles.data ?? [];
                                                const target =
                                                    ordered[
                                                        ordered.findIndex(
                                                            (item) =>
                                                                item.id ===
                                                                role.id,
                                                        ) +
                                                            (event.key ===
                                                            "ArrowUp"
                                                                ? -1
                                                                : 1)
                                                    ];
                                                if (target)
                                                    void moveRole(role, target);
                                            }}
                                        >
                                            <GripVertical size={17} />
                                        </Button>
                                    ) : (
                                        <span
                                            className="role-fixed"
                                            title="Fixed hierarchy"
                                        >
                                            <LockKeyhole size={15} />
                                        </span>
                                    )}
                                    <div className="resource-title">
                                        <strong>{role.name}</strong>
                                        <small>
                                            {role.kind === "owner"
                                                ? "Protected owner role"
                                                : role.kind === "everyone"
                                                  ? "Default access for every account"
                                                  : (role.description ??
                                                    "Custom role")}
                                        </small>
                                    </div>
                                    {role.kind === "custom" &&
                                        canManageRole(access, role) && (
                                            <>
                                                {can(20) && (
                                                    <Button
                                                        className="text-button destructive"
                                                        onClick={() =>
                                                            setDeleting(role)
                                                        }
                                                    >
                                                        Delete
                                                    </Button>
                                                )}
                                            </>
                                        )}
                                    <Button
                                        className="secondary"
                                        onClick={() => setSelected(role)}
                                    >
                                        View role
                                        <ChevronRight size={14} />
                                    </Button>
                                </div>
                            ))}
                    </div>
                </>
            )}
            <AnimatePresence propagate>
                {creating && (
                    <ResourceForm
                        title="New role"
                        icon={Shield}
                        description="You can assign permissions and add members after creating the role."
                        path="/roles"
                        fields={[
                            {
                                key: "name",
                                label: "Name",
                                placeholder: "Support team",
                                required: true,
                            },
                            { key: "color_hex", label: "Color", type: "color" },
                            {
                                key: "description",
                                label: "Description",
                                type: "textarea",
                                placeholder:
                                    "Helps customers manage their instances",
                            },
                        ]}
                        onClose={() => setCreating(false)}
                        onSaved={refresh}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence propagate>
                {deleting && (
                    <Confirm
                        title={`Delete ${deleting.name}?`}
                        description="This removes the role and its assignments. Members will lose permissions granted by this role."
                        action="Delete role"
                        confirmation={deleting.name}
                        onClose={() => setDeleting(null)}
                        onConfirm={async () => {
                            await api(`/roles/${deleting.id}`, "DELETE");
                            toast.success("Role deleted.");
                            refresh();
                        }}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence propagate>
                {selected && (
                    <RoleDetails
                        role={selected}
                        catalog={catalog.data ?? []}
                        onClose={() => setSelected(null)}
                        onSaved={refresh}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
function memberLabel({ name, username }: { name: string; username: string }) {
    return name ? name + " (@" + username + ")" : "@" + username;
}

function RoleDetails({
    role,
    catalog,
    onClose,
    onSaved,
}: {
    role: Role;
    catalog: Permission[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const { access } = useAuth();
    const [tab, setTab] = useState(
        role.kind === "everyone"
            ? "permissions"
            : role.kind === "owner"
              ? "members"
              : "details",
    );
    const [permissionSearch, setPermissionSearch] = useState("");
    const [discarding, setDiscarding] = useState(false);
    const [mask, setMask] = useState(BigInt(role.permissions));
    const [instanceMask, setInstanceMask] = useState(
        BigInt(role.instance_permissions ?? "0"),
    );
    const panelChanged = mask !== BigInt(role.permissions);
    const instancesChanged =
        instanceMask !== BigInt(role.instance_permissions ?? "0");
    const grantsChanged = panelChanged || instancesChanged;
    const [name, setName] = useState(role.name);
    const [description, setDescription] = useState(role.description ?? "");
    const [color, setColor] = useState(role.color_hex ?? "");
    const [savingGrants, setSavingGrants] = useState(false);
    const [assigning, setAssigning] = useState(false);
    const [pickerVersion, setPickerVersion] = useState(0);
    const {
        search,
        setSearch,
        query,
        cursors: memberCursors,
        setCursors: setMemberCursors,
    } = useMemberFilter();
    const memberCursor = memberCursors[memberCursors.length - 1];
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const lower = canManageRole(access, role);
    const canGrants = lower && allowed(access, 19);
    const canMetadata = role.kind === "custom" && lower && allowed(access, 18);
    const canViewMembers = allowed(access, 24);
    const canAssign = lower && allowed(access, 22);
    const canRemove = lower && allowed(access, 23);
    const picking = canAssign && (!canViewMembers || assigning);
    const params = new URLSearchParams({ limit: "50" });
    if (memberCursor) params.set("before", memberCursor);
    if (query) params.set("q", query);
    const members = useData<{
        members: RoleMember[];
        next_cursor: string | null;
    }>(
        canViewMembers && role.kind !== "everyone"
            ? "/roles/" + role.id + "/members?" + params
            : null,
    );
    const nextCursor = members.data?.next_cursor;
    const [confirm, setConfirm] = useState<{
        id: string;
        name: string;
        remove: boolean;
    } | null>(null);
    const metadataChanged =
        name !== role.name ||
        description !== (role.description ?? "") ||
        color !== (role.color_hex ?? "");
    const dirty = metadataChanged || grantsChanged;
    function closeEditor() {
        if (busy) return;
        if (dirty) setDiscarding(true);
        else onClose();
    }
    async function saveRole() {
        setBusy(true);
        try {
            const body = {
                ...(canMetadata && metadataChanged
                    ? {
                          name,
                          description: description || null,
                          color_hex: color || null,
                      }
                    : {}),
                ...(canGrants && panelChanged
                    ? { permissions: mask.toString() }
                    : {}),
                ...(canGrants && instancesChanged
                    ? { instance_permissions: instanceMask.toString() }
                    : {}),
            };
            await api(`/roles/${role.id}`, "PATCH", body);
            toast.success("Role saved.");
            onSaved();
            onClose();
        } catch (error) {
            setError((error as Error).message);
        } finally {
            setBusy(false);
        }
    }
    return (
        <Dialog
            title={role.kind === "everyone" ? "Default permissions" : role.name}
            onClose={closeEditor}
        >
            <Tabs.Root
                className="role-editor"
                value={tab}
                onValueChange={setTab}
            >
                {role.kind === "owner" && (
                    <p className="system-role-info muted">
                        Owner is a protected role for panel administrators.
                        Owners have full access to the panel. Ownership is
                        managed separately and cannot be assigned or removed
                        here.
                    </p>
                )}
                {role.kind === "everyone" && (
                    <p className="system-role-info muted">
                        Base permissions granted to every account, in addition
                        to their assigned roles.
                    </p>
                )}
                {role.kind === "custom" && (
                    <Tabs.List
                        className="role-editor-tabs"
                        aria-label="Role settings"
                    >
                        <Tabs.Trigger value="details">Details</Tabs.Trigger>
                        <Tabs.Trigger value="permissions">
                            Permissions
                        </Tabs.Trigger>
                        {(canViewMembers || canAssign) && (
                            <Tabs.Trigger value="members">Members</Tabs.Trigger>
                        )}
                    </Tabs.List>
                )}
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (busy) return;
                        if (grantsChanged) setSavingGrants(true);
                        else void saveRole();
                    }}
                >
                    {role.kind === "custom" && (
                        <Tabs.Content value="details">
                            <Label>
                                Name
                                <Input
                                    value={name}
                                    disabled={!canMetadata}
                                    onChange={(event) =>
                                        setName(event.target.value)
                                    }
                                    required
                                />
                            </Label>
                            {canMetadata && (
                                <>
                                    <Label>
                                        Description
                                        <Textarea
                                            value={description}
                                            onChange={(event) =>
                                                setDescription(
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </Label>
                                    <Label>
                                        Color
                                        <div className="color-control">
                                            <Input
                                                type="color"
                                                aria-label="Role color"
                                                value={`#${color || "1c2c90"}`}
                                                onChange={(event) => {
                                                    const value =
                                                        event.target.value
                                                            .slice(1)
                                                            .toUpperCase();
                                                    if (
                                                        !color &&
                                                        value === "1C2C90"
                                                    )
                                                        return;
                                                    setColor(value);
                                                }}
                                            />
                                            <span className="muted">
                                                {color
                                                    ? "Custom color"
                                                    : "Default"}
                                            </span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="text-button"
                                                disabled={!color}
                                                onClick={() => setColor("")}
                                            >
                                                Reset
                                            </Button>
                                        </div>
                                    </Label>
                                </>
                            )}
                        </Tabs.Content>
                    )}
                    {role.kind !== "owner" && (
                        <Tabs.Content value="permissions">
                            <Label className="permission-search">
                                Search permissions
                                <Input
                                    type="search"
                                    placeholder="Search by name or description…"
                                    value={permissionSearch}
                                    onChange={(event) =>
                                        setPermissionSearch(event.target.value)
                                    }
                                />
                            </Label>
                            <PermissionList
                                catalog={catalog}
                                search={permissionSearch}
                                everyone={role.kind === "everyone"}
                                editable={canGrants}
                                mask={mask}
                                instanceMask={instanceMask}
                                setMask={setMask}
                                setInstanceMask={setInstanceMask}
                            />
                        </Tabs.Content>
                    )}
                    {error && <ErrorNotice message={error} />}
                    <div className="dialog-actions" hidden={tab === "members"}>
                        <Button
                            className="secondary"
                            type="button"
                            onClick={closeEditor}
                        >
                            Close
                        </Button>
                        {(canMetadata || canGrants) && (
                            <Button disabled={busy || !dirty}>
                                {role.kind === "everyone"
                                    ? "Save permissions"
                                    : "Save role"}
                            </Button>
                        )}
                    </div>
                </form>
                {role.kind !== "everyone" && (
                    <Tabs.Content value="members" className="role-members">
                        {picking ? (
                            <>
                                <div className="role-member-toolbar">
                                    <h3>Assign member</h3>
                                    {canViewMembers && (
                                        <Button
                                            type="button"
                                            className="text-button"
                                            onClick={() => setAssigning(false)}
                                        >
                                            Back to members
                                        </Button>
                                    )}
                                </div>
                                <MemberPicker
                                    key={pickerVersion}
                                    action="Assign"
                                    roleId={
                                        canViewMembers ? role.id : undefined
                                    }
                                    status={(item) =>
                                        "assigned" in item && item.assigned
                                            ? "Assigned"
                                            : undefined
                                    }
                                    onSelect={(item) => {
                                        if ("username" in item)
                                            setConfirm({
                                                id: item.id,
                                                name: memberLabel(item),
                                                remove: false,
                                            });
                                    }}
                                />
                            </>
                        ) : canViewMembers ? (
                            <>
                                <div className="role-member-toolbar">
                                    <MemberSearchInput
                                        aria-label="Search role members by name or username"
                                        placeholder="Search members"
                                        value={search}
                                        onChange={setSearch}
                                        busy={
                                            members.loading ||
                                            members.refreshing ||
                                            search.trim() !== query
                                        }
                                    />
                                    {canAssign && (
                                        <Button
                                            type="button"
                                            className="secondary"
                                            aria-label="Assign member"
                                            onClick={() => setAssigning(true)}
                                        >
                                            <Plus /> Assign
                                        </Button>
                                    )}
                                </div>
                                {members.loading ? (
                                    <Skeleton />
                                ) : members.error ? (
                                    <ErrorNotice
                                        message={members.error}
                                        retry={members.refresh}
                                    />
                                ) : members.data?.members.length ? (
                                    <ul
                                        className="role-member-list"
                                        aria-label="Role members"
                                    >
                                        {members.data.members.map((member) => (
                                            <RoleMemberRow
                                                key={member.user_id}
                                                member={member}
                                                onRemove={
                                                    canRemove
                                                        ? () =>
                                                              setConfirm({
                                                                  id: member.user_id,
                                                                  name: memberLabel(
                                                                      member,
                                                                  ),
                                                                  remove: true,
                                                              })
                                                        : undefined
                                                }
                                            />
                                        ))}
                                    </ul>
                                ) : (
                                    <p
                                        className="role-member-empty muted"
                                        role="status"
                                    >
                                        {query
                                            ? "No members match this search."
                                            : "No members assigned yet."}
                                    </p>
                                )}
                                {(memberCursors.length > 0 || nextCursor) && (
                                    <div className="pagination">
                                        <span className="muted">
                                            Page {memberCursors.length + 1}
                                        </span>
                                        <Button
                                            className="secondary"
                                            disabled={
                                                !memberCursors.length ||
                                                members.loading
                                            }
                                            onClick={() =>
                                                setMemberCursors((old) =>
                                                    old.slice(0, -1),
                                                )
                                            }
                                        >
                                            Previous
                                        </Button>
                                        <Button
                                            className="secondary"
                                            disabled={
                                                !nextCursor || members.loading
                                            }
                                            onClick={() => {
                                                if (nextCursor)
                                                    setMemberCursors((old) => [
                                                        ...old,
                                                        nextCursor,
                                                    ]);
                                            }}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="muted">
                                You don’t have permission to view members.
                            </p>
                        )}
                    </Tabs.Content>
                )}
            </Tabs.Root>
            <AnimatePresence propagate>
                {discarding && (
                    <Confirm
                        title="Discard changes?"
                        description="Your unsaved role changes will be lost."
                        action="Discard changes"
                        onClose={() => setDiscarding(false)}
                        onConfirm={async () => onClose()}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence propagate>
                {savingGrants && (
                    <Confirm
                        title="Save role permissions?"
                        description={
                            role.kind === "everyone"
                                ? "This changes the default permissions of every account on the panel."
                                : "This changes access for every member assigned to this role."
                        }
                        action="Save permissions"
                        onConfirm={saveRole}
                        onClose={() => setSavingGrants(false)}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence propagate>
                {confirm && (
                    <Confirm
                        title={
                            confirm.remove
                                ? "Remove member’s role?"
                                : "Assign role?"
                        }
                        description={
                            confirm.remove
                                ? "Remove " +
                                  role.name +
                                  " from " +
                                  confirm.name +
                                  "?"
                                : "Give " +
                                  confirm.name +
                                  " the permissions of " +
                                  role.name +
                                  "?"
                        }
                        action={confirm.remove ? "Remove role" : "Assign role"}
                        onClose={() => setConfirm(null)}
                        onConfirm={async () => {
                            await api(
                                `/users/${confirm.id}/roles/${role.id}`,
                                confirm.remove ? "DELETE" : "PUT",
                                {},
                            );
                            toast.success("Member access updated.");
                            setAssigning(false);
                            setPickerVersion((v) => v + 1);
                            if (!confirm.remove) {
                                setSearch("");
                                setMemberCursors([]);
                            } else if (
                                members.data?.members.length === 1 &&
                                memberCursors.length
                            ) {
                                setMemberCursors((old) => old.slice(0, -1));
                            }
                            void members.refresh();
                            onSaved();
                        }}
                    />
                )}
            </AnimatePresence>
        </Dialog>
    );
}

function RoleMemberRow({
    member,
    onRemove,
}: {
    member: RoleMember;
    onRemove?: () => void;
}) {
    const label = memberLabel(member);
    return (
        <li className="member-row">
            <Popover.Root>
                <Popover.Trigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        className="member-profile-card"
                        aria-label={`View profile for ${label}`}
                    >
                        <span className="member-avatar" aria-hidden>
                            {initials(member.name, member.username)}
                        </span>
                        <span>
                            <strong>
                                {displayName(member.name, member.username)}
                            </strong>
                            {member.name && <small>@{member.username}</small>}
                        </span>
                        <ChevronRight size={15} aria-hidden />
                    </Button>
                </Popover.Trigger>
                <Popover.Portal>
                    <Popover.Content
                        className="member-profile-popover"
                        side="right"
                        align="start"
                        sideOffset={10}
                        collisionPadding={16}
                        hideWhenDetached
                        aria-label={`Profile for ${label}`}
                    >
                        <MemberProfile member={member} />
                    </Popover.Content>
                </Popover.Portal>
            </Popover.Root>
            {onRemove && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="icon-button role-member-remove"
                    aria-label={`Remove role from ${label}`}
                    title="Remove role"
                    onClick={onRemove}
                >
                    <UserMinus size={16} />
                </Button>
            )}
        </li>
    );
}

function MemberProfile({ member }: { member: RoleMember }) {
    const { access } = useAuth();
    const roles = useData<Role[]>(
        allowed(access, 32) ? `/users/${member.user_id}/roles` : null,
    );
    return (
        <>
            <div className="member-profile-heading">
                <span className="member-avatar">
                    {initials(member.name, member.username)}
                </span>
                <div>
                    <strong>{displayName(member.name, member.username)}</strong>
                    {member.name && <p className="muted">@{member.username}</p>}
                </div>
            </div>
            <p className="member-assignment-date muted">
                Role assigned{" "}
                <time dateTime={member.assigned_at}>
                    {date(member.assigned_at)}
                </time>
            </p>
            {allowed(access, 32) && (
                <section>
                    <h3>Roles</h3>
                    {roles.loading ? (
                        <Skeleton />
                    ) : roles.error ? (
                        <ErrorNotice message={roles.error} />
                    ) : (
                        <div className="profile-role-list">
                            {roles.data
                                ?.filter((role) => role.kind !== "everyone")
                                .map((role) => (
                                    <span key={role.id}>{role.name}</span>
                                ))}
                            {roles.data &&
                                !roles.data.some(
                                    (role) => role.kind !== "everyone",
                                ) && (
                                    <p className="muted">No assigned roles.</p>
                                )}
                        </div>
                    )}
                </section>
            )}
        </>
    );
}
