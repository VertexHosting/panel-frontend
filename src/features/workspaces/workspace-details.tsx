"use client";

import { useEffect, useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { Plus, UserPlus } from "lucide-react";
import { Tabs } from "radix-ui";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { field } from "@/lib/form-data";
import { PageHeader } from "@/components/page-header";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FormDialog } from "@/components/forms/form-dialog";
import { Text } from "@/components/forms/form-fields";
import { displayName } from "@/features/users/user";
import { useAuth } from "@/features/auth/session";
import { type Instance, instanceLabel } from "@/features/instances/instance";
import { InstanceList } from "@/features/instances/instance-list";
import {
    describe,
    has,
    visibleInstances,
    type Details,
    type Workspace,
    WorkspacePermission,
} from "./workspace";
import { Members, type MemberAction } from "./members";
import { MemberForm, Exceptions } from "./permissions";
import "./workspaces.css";

type Action =
    { kind: "rename" | "delete" | "leave" | "invite" | "add" } | MemberAction;

export function WorkspaceDetails({ id }: { id: string }) {
    const router = useRouter();
    const { user } = useAuth();
    const path = "/workspaces/" + encodeURIComponent(id);
    const result = useApiData<Details>(path);
    const [action, show] = useState<Action>();
    const [revision, setRevision] = useState(0);
    const [tab, setTab] = useState("Instances");
    const data = result.data;
    const close = () => show(undefined);
    const refresh = () => void result.refresh();
    if (result.error)
        return <ErrorNotice message={result.error} retry={result.refresh} />;
    if (!data) return <Skeleton />;
    const w = data.workspace;
    const can = (bit: number) => has(w.permissions, bit);
    const tabs = [
        "Instances",
        ...(can(WorkspacePermission.ViewMembers) ? ["Members"] : []),
        "Settings",
    ];
    const member = action && "member" in action ? action.member : null;
    return (
        <div className="guest spaces">
            <PageHeader
                title={w.name}
                description={
                    w.is_owner
                        ? "You own this workspace"
                        : "Owned by " + displayName(w.owner_name, w.owner)
                }
                actions={
                    <>
                        {w.is_owner && tab === "Instances" && (
                            <Button
                                className="secondary"
                                onClick={() => show({ kind: "add" })}
                            >
                                <Plus />
                                Add instance
                            </Button>
                        )}
                        {can(WorkspacePermission.InviteMembers) &&
                            tab !== "Settings" && (
                                <Button
                                    onClick={() => show({ kind: "invite" })}
                                >
                                    <UserPlus />
                                    Invite
                                </Button>
                            )}
                    </>
                }
            />
            <Tabs.Root
                value={tabs.includes(tab) ? tab : "Instances"}
                onValueChange={setTab}
            >
                <Tabs.List
                    className="guest-tabs"
                    aria-label="Workspace sections"
                >
                    {tabs.map((name) => (
                        <Tabs.Trigger key={name} value={name}>
                            {name}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>
                <Tabs.Content value="Instances">
                    <InstanceList key={revision} workspace={w.id} />
                </Tabs.Content>
                {can(WorkspacePermission.ViewMembers) && (
                    <Tabs.Content value="Members">
                        <Members data={data} show={show} />
                    </Tabs.Content>
                )}
                <Tabs.Content value="Settings" className="guest-stack">
                    <section className="guest-card">
                        <div className="guest-bar">
                            <div>
                                <strong>{w.name}</strong>
                            </div>
                            {can(WorkspacePermission.Rename) && (
                                <Button
                                    className="secondary"
                                    onClick={() => show({ kind: "rename" })}
                                >
                                    Rename
                                </Button>
                            )}
                        </div>
                        <div className="guest-bar">
                            <div className="space-copy">
                                <strong>Your access</strong>
                                <small>
                                    {w.is_owner
                                        ? "Full workspace access"
                                        : describe(w.permissions)}
                                </small>
                            </div>
                        </div>
                        <div className="guest-bar">
                            <Button
                                className="danger"
                                onClick={() =>
                                    show({
                                        kind: w.is_owner ? "delete" : "leave",
                                    })
                                }
                            >
                                {w.is_owner
                                    ? "Delete workspace"
                                    : "Leave workspace"}
                            </Button>
                        </div>
                    </section>
                </Tabs.Content>
            </Tabs.Root>
            <AnimatePresence>
                {action?.kind === "rename" && (
                    <FormDialog
                        title="Rename workspace"
                        action="Save"
                        onClose={close}
                        submit={async (form) => {
                            await api(path, "PATCH", {
                                name: field(form, "name"),
                            });
                            refresh();
                        }}
                    >
                        <Text
                            label="Name"
                            name="name"
                            value={w.name}
                            required
                        />
                    </FormDialog>
                )}
                {action?.kind === "add" && (
                    <AddInstance
                        workspace={w}
                        onClose={close}
                        refresh={() => setRevision((n) => n + 1)}
                    />
                )}
                {(action?.kind === "invite" || action?.kind === "edit") && (
                    <MemberForm
                        data={data}
                        member={member ?? undefined}
                        refresh={refresh}
                        onClose={close}
                    />
                )}
                {action?.kind === "overrides" && (
                    <Exceptions
                        data={data}
                        member={action.member}
                        refresh={refresh}
                        onClose={close}
                    />
                )}
                {member &&
                    (action?.kind === "remove" ||
                        action?.kind === "cancel") && (
                        <Confirm
                            title={
                                action.kind === "remove"
                                    ? "Remove " +
                                      displayName(
                                          member.name,
                                          member.username,
                                      ) +
                                      "?"
                                    : "Revoke invitation?"
                            }
                            description={
                                action.kind === "remove"
                                    ? "This revokes workspace access and clears their overrides. Credentials already stored inside guests will still work."
                                    : displayName(
                                          member.name,
                                          member.username,
                                      ) +
                                      " won’t be able to accept this invitation."
                            }
                            action={
                                action.kind === "remove" ? "Remove" : "Revoke"
                            }
                            onClose={close}
                            onConfirm={async () => {
                                await api(
                                    path +
                                        (action.kind === "remove"
                                            ? "/members/"
                                            : "/invitations/") +
                                        member.user_id,
                                    "DELETE",
                                );
                                refresh();
                            }}
                        />
                    )}
                {(action?.kind === "delete" || action?.kind === "leave") && (
                    <Confirm
                        title={
                            w.is_owner
                                ? "Delete workspace?"
                                : "Leave workspace?"
                        }
                        action={w.is_owner ? "Delete" : "Leave"}
                        description={
                            w.is_owner
                                ? "Move all instances out first. Deleting the workspace removes all memberships and invitations."
                                : "You’ll lose access to shared instances and need another invitation to rejoin."
                        }
                        confirmation={w.name}
                        onClose={close}
                        onConfirm={async () => {
                            await api(
                                w.is_owner
                                    ? path
                                    : path + "/members/" + user.id,
                                "DELETE",
                            );
                            router.replace("/workspaces");
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

function AddInstance({
    workspace,
    onClose,
    refresh,
}: {
    workspace: Workspace;
    onClose: () => void;
    refresh: () => void;
}) {
    const [rows, setRows] = useState<Instance[]>();
    const [error, setError] = useState("");
    const [id, setId] = useState("");
    useEffect(() => {
        let ignore = false;
        visibleInstances()
            .then((r) => {
                if (!ignore) setRows(r);
            })
            .catch((e) => {
                if (!ignore) setError(e.message);
            });
        return () => {
            ignore = true;
        };
    }, []);
    const current = rows?.find((r) => r.id === id);
    return (
        <FormDialog
            title={"Add to " + workspace.name}
            action="Move instance"
            onClose={onClose}
            disabled={!current}
            confirmation={current?.name}
            submit={async () => {
                if (!current) return;
                await api("/me/instances/" + current.id, "PUT", {
                    workspace_id: workspace.id,
                });
                toast.success("Instance moved");
                refresh();
            }}
        >
            {error ? (
                <ErrorNotice message={error} />
            ) : !rows ? (
                <Skeleton />
            ) : !rows.length ? (
                <p>No personal instances available to move.</p>
            ) : (
                <Label>
                    Personal instance
                    <NativeSelect
                        required
                        value={id}
                        onChange={(e) => setId(e.target.value)}
                    >
                        <option value="">Choose an instance</option>
                        {rows.map((r) => (
                            <option key={r.id} value={r.id}>
                                {instanceLabel(r, rows)}
                            </option>
                        ))}
                    </NativeSelect>
                </Label>
            )}
            {current && (
                <p>
                    Members of {workspace.name} will immediately get their
                    configured access to this guest and its existing data.
                </p>
            )}
        </FormDialog>
    );
}
