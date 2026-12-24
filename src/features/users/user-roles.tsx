"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, canManageRole, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
    NativeSelect,
    NativeSelectOption,
} from "@/components/ui/native-select";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import type { Role } from "@/features/roles/role";
import { useAuth } from "@/features/auth/session";
import type { Details } from "./account";

export function UserRoles({
    account,
    refresh,
}: {
    account: Details;
    refresh: () => Promise<void>;
}) {
    const { user, access, refresh: refreshAccess } = useAuth();
    const [assign, setAssign] = useState(false);
    const [remove, setRemove] = useState<Role | null>(null);
    const self = user.id === account.id;
    const base = "/users/" + account.id + "/roles";
    const current = useApiData<Role[]>(self ? "/me/roles" : base);
    const canAssign =
        account.can_manage_roles &&
        hasPermission(access, Permission.RolesView) &&
        hasPermission(access, Permission.RolesAssign);
    const roles = useApiData<Role[]>(canAssign ? "/roles" : null);
    const assigned =
        current.data?.filter((role) => role.kind !== "everyone") ?? [];

    function manageable(role: Role) {
        return (
            account.can_manage_roles &&
            role.kind === "custom" &&
            canManageRole(access, role)
        );
    }
    const available =
        roles.data?.filter(
            (role) =>
                manageable(role) &&
                !assigned.some((item) => item.id === role.id),
        ) ?? [];

    async function change(id: string, method: "PUT" | "DELETE") {
        await api(base + "/" + id, method);
        toast.success(method === "PUT" ? "Role assigned" : "Role removed");
        await Promise.all([
            current.refresh(),
            refresh(),
            self && refreshAccess(),
        ]);
    }

    return (
        <section className="surface-panel admin-block">
            <div className="admin-line">
                <h2>Roles</h2>
                {canAssign &&
                    current.data &&
                    !current.error &&
                    !!available.length && (
                        <Button
                            className="secondary"
                            onClick={() => setAssign(true)}
                        >
                            <Plus />
                            Assign role
                        </Button>
                    )}
            </div>
            {current.loading && <Skeleton />}
            {current.error && (
                <ErrorNotice message={current.error} retry={current.refresh} />
            )}
            {canAssign && roles.error && (
                <ErrorNotice message={roles.error} retry={roles.refresh} />
            )}
            {current.data &&
                (!assigned.length ? (
                    <p className="muted">No assigned roles</p>
                ) : (
                    <div>
                        {assigned.map((role) => (
                            <div
                                key={role.id}
                                className="admin-line admin-record"
                            >
                                <div>
                                    <span
                                        className="admin-role-color"
                                        style={{
                                            background: role.color_hex
                                                ? "#" + role.color_hex
                                                : "var(--muted)",
                                        }}
                                    />
                                    {role.name}
                                </div>
                                {hasPermission(
                                    access,
                                    Permission.RolesRevoke,
                                ) &&
                                    manageable(role) && (
                                        <Button
                                            className="secondary"
                                            onClick={() => setRemove(role)}
                                        >
                                            Remove
                                        </Button>
                                    )}
                            </div>
                        ))}
                    </div>
                ))}
            <AnimatePresence>
                {assign && canAssign && (
                    <FormDialog
                        key="assign"
                        title="Assign role"
                        action="Assign"
                        onClose={() => setAssign(false)}
                        submit={async (form) =>
                            change(String(form.get("role")), "PUT")
                        }
                    >
                        <Label>
                            Role for {account.name}
                            <NativeSelect name="role" required defaultValue="">
                                <NativeSelectOption value="" disabled>
                                    Choose a role
                                </NativeSelectOption>
                                {available.map((role) => (
                                    <NativeSelectOption
                                        key={role.id}
                                        value={role.id}
                                    >
                                        {role.name}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </Label>
                    </FormDialog>
                )}
                {remove && (
                    <Confirm
                        key="remove"
                        title={"Remove “" + remove.name + "”?"}
                        action="Remove role"
                        description={
                            account.name +
                            " will lose access granted only by this role."
                        }
                        onClose={() => setRemove(null)}
                        onConfirm={() => change(remove.id, "DELETE")}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
