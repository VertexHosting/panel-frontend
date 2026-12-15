"use client";
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth, allowed } from "@/lib/auth";
import { useData } from "@/lib/data";
import { Form } from "../instances/forms";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { NativeSelect, NativeSelectOption } from "../ui/native-select";
import { Confirm, ErrorNotice, Skeleton } from "../common";
import type { Details } from "./account";

type Role = {
    id: string;
    kind: string;
    name: string;
    color_hex?: string | null;
    permissions: string;
    position: number;
};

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
    const current = useData<Role[]>(self ? "/me/roles" : base);
    const canAssign =
        account.can_manage_roles && allowed(access, 16) && allowed(access, 22);
    const roles = useData<Role[]>(canAssign ? "/roles" : null);
    const assigned =
        current.data?.filter((role) => role.kind !== "everyone") ?? [];
    const effective = BigInt(access.effective_permissions);

    function manageable(role: Role) {
        const mask = BigInt(role.permissions);
        return (
            account.can_manage_roles &&
            role.kind === "custom" &&
            role.position > access.highest_position &&
            (effective & mask) === mask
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
                                {allowed(access, 23) && manageable(role) && (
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
                    <Form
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
                    </Form>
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
