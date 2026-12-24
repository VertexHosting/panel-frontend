import { useState, type FormEvent } from "react";
import { AnimatePresence } from "motion/react";
import { Tabs } from "radix-ui";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, canManageRole, Permission } from "@/lib/permissions";
import { Dialog, Confirm } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import {
    PermissionList,
    type PermissionDetails,
} from "@/components/permission-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/session";
import { RoleMembers } from "./role-members";
import type { Role } from "./role";

const defaultColor = "1C2C90";

type Props = {
    role: Role;
    catalog: PermissionDetails[];
    onClose: () => void;
    onSaved: () => void;
};

type RoleUpdate = Partial<
    Pick<
        Role,
        | "name"
        | "description"
        | "color_hex"
        | "permissions"
        | "instance_permissions"
    >
>;

export function RoleEditor({ role, catalog, onClose, onSaved }: Props) {
    const { access } = useAuth();
    const manageable = canManageRole(access, role);
    const canEditPermissions =
        manageable && hasPermission(access, Permission.RolesUpdatePermissions);
    const canEditDetails =
        role.kind === "custom" &&
        manageable &&
        hasPermission(access, Permission.RolesUpdate);
    const canViewMembers = hasPermission(access, Permission.RolesViewMembers);
    const canAssign =
        manageable && hasPermission(access, Permission.RolesAssign);
    const canRemove =
        manageable && hasPermission(access, Permission.RolesRevoke);

    const [tab, setTab] = useState(initialTab(role));
    const [name, setName] = useState(role.name);
    const [description, setDescription] = useState(role.description ?? "");
    const [color, setColor] = useState(role.color_hex ?? "");
    const [permissionSearch, setPermissionSearch] = useState("");
    const [panelMask, setPanelMask] = useState(BigInt(role.permissions));
    const [instanceMask, setInstanceMask] = useState(
        BigInt(role.instance_permissions ?? "0"),
    );
    const [discarding, setDiscarding] = useState(false);
    const [savingGrants, setSavingGrants] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const detailsChanged =
        name !== role.name ||
        description !== (role.description ?? "") ||
        color !== (role.color_hex ?? "");
    const panelChanged = panelMask !== BigInt(role.permissions);
    const instancesChanged =
        instanceMask !== BigInt(role.instance_permissions ?? "0");
    const grantsChanged = panelChanged || instancesChanged;
    const dirty = detailsChanged || grantsChanged;

    function closeEditor() {
        if (busy) return;
        if (dirty) setDiscarding(true);
        else onClose();
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        if (grantsChanged) setSavingGrants(true);
        else void saveRole();
    }

    async function saveRole() {
        // Omitted fields keep their existing value. Null clears an optional field.
        const body: RoleUpdate = {};
        if (canEditDetails && detailsChanged) {
            body.name = name;
            body.description = description || null;
            body.color_hex = color || null;
        }
        if (canEditPermissions && panelChanged)
            body.permissions = panelMask.toString();
        if (canEditPermissions && instancesChanged)
            body.instance_permissions = instanceMask.toString();

        setBusy(true);
        try {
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
                <form onSubmit={submit}>
                    {role.kind === "custom" && (
                        <Tabs.Content value="details">
                            <Label>
                                Name
                                <Input
                                    value={name}
                                    disabled={!canEditDetails}
                                    onChange={(event) =>
                                        setName(event.target.value)
                                    }
                                    required
                                />
                            </Label>
                            {canEditDetails && (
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
                                        <RoleColor
                                            value={color}
                                            onChange={setColor}
                                        />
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
                                editable={canEditPermissions}
                                mask={panelMask}
                                instanceMask={instanceMask}
                                setMask={setPanelMask}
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
                        {(canEditDetails || canEditPermissions) && (
                            <Button disabled={busy || !dirty}>
                                {role.kind === "everyone"
                                    ? "Save permissions"
                                    : "Save role"}
                            </Button>
                        )}
                    </div>
                </form>

                {role.kind !== "everyone" && (
                    <RoleMembers
                        role={role}
                        canView={canViewMembers}
                        canAssign={canAssign}
                        canRemove={canRemove}
                        onSaved={onSaved}
                    />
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
        </Dialog>
    );
}

function initialTab(role: Role) {
    if (role.kind === "everyone") return "permissions";
    if (role.kind === "owner") return "members";
    return "details";
}

function RoleColor({
    value,
    onChange,
}: {
    value: string;
    onChange: (color: string) => void;
}) {
    return (
        <div className="color-control">
            <Input
                type="color"
                aria-label="Role color"
                value={`#${value || defaultColor}`}
                onChange={(event) => {
                    const color = event.target.value.slice(1).toUpperCase();
                    if (!value && color === defaultColor) return;
                    onChange(color);
                }}
            />
            <span className="muted">{value ? "Custom color" : "Default"}</span>
            <Button
                type="button"
                variant="ghost"
                className="text-button"
                disabled={!value}
                onClick={() => onChange("")}
            >
                Reset
            </Button>
        </div>
    );
}
