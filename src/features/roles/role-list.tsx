"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { ChevronRight, LockKeyhole, Plus, Shield } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import type { PermissionDetails } from "@/components/permission-list";
import { ResourceForm } from "@/components/forms/resource-form";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import { RoleEditor } from "./role-editor";
import { CustomRoles } from "./custom-roles";
import type { Role } from "./role";

export function RoleList() {
    const { access, refresh: refreshAccess } = useAuth();
    const canView = hasPermission(access, Permission.RolesView);
    const roles = useApiData<Role[]>(canView ? "/roles" : null);
    const catalog = useApiData<PermissionDetails[]>(
        hasPermission(access, Permission.PermissionsViewCatalog)
            ? "/permissions"
            : null,
    );
    const [selected, setSelected] = useState<Role | null>(null);
    const [creating, setCreating] = useState(false);
    const [deleting, setDeleting] = useState<Role | null>(null);

    async function refreshRoles() {
        // The current user's own permissions can change along with a role.
        try {
            await Promise.all([roles.refresh(), refreshAccess()]);
        } catch {
            toast.error(
                "Role saved. Refresh the page to reload your permissions.",
            );
        }
    }

    if (!canView)
        return (
            <ErrorNotice message="You don’t have permission to view this page." />
        );

    const ordered = roles.data ?? [];
    const systemRoles = ordered.filter((role) => role.kind !== "custom");
    systemRoles.sort(
        (a, b) => Number(b.kind === "everyone") - Number(a.kind === "everyone"),
    );

    return (
        <>
            <PageHeader
                title="Roles and permissions"
                description="Drag roles to change their hierarchy. Higher roles have more authority."
                actions={
                    hasPermission(access, Permission.RolesCreate) ? (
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
                        {systemRoles.map((role) => (
                            <SystemRoleCard
                                key={role.id}
                                role={role}
                                onOpen={() => setSelected(role)}
                            />
                        ))}
                    </div>
                    <CustomRoles
                        roles={ordered}
                        onOpen={setSelected}
                        onDelete={setDeleting}
                        onReordered={refreshRoles}
                    />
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
                        onSaved={refreshRoles}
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
                            void refreshRoles();
                        }}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence propagate>
                {selected && (
                    <RoleEditor
                        role={selected}
                        catalog={catalog.data ?? []}
                        onClose={() => setSelected(null)}
                        onSaved={refreshRoles}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function SystemRoleCard({ role, onOpen }: { role: Role; onOpen: () => void }) {
    const everyone = role.kind === "everyone";
    const Icon = everyone ? Shield : LockKeyhole;

    return (
        <Button className="system-role-card" onClick={onOpen}>
            <Icon size={20} />
            <span>
                <strong>{everyone ? "Default permissions" : role.name}</strong>
                <small>
                    {everyone
                        ? "Base access for every account"
                        : "Protected system role · full access"}
                </small>
            </span>
            <ChevronRight size={16} />
        </Button>
    );
}
