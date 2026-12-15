"use client";
import { useState } from "react";
import { api, displayName } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import type { Workspace } from "@/lib/workspaces";
import type { GuestContext } from "@/lib/instances";
import { Form } from "./forms";
import { ErrorNotice, Skeleton } from "../common";
import { Button } from "../ui/button";
import {
    MemberPicker,
    SelectedMember,
    type SearchResult,
} from "../member-search";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";

type Props = GuestContext & { onClose: () => void };

export function MoveInstance({ row, base, refresh, onClose }: Props) {
    const { user } = useAuth();
    const list = useData<Workspace[]>("/workspaces");
    const [selected, setSelected] = useState("");
    const choices =
        list.data?.filter((w) => w.is_owner && w.id !== row.workspace_id) ?? [];
    return (
        <Form
            title="Move instance"
            action="Move"
            disabled={!selected}
            confirmation={selected ? row.name : undefined}
            onClose={onClose}
            submit={async () => {
                if (!selected) return;
                await api(
                    base,
                    "PUT",
                    selected === "personal"
                        ? { owner_id: user.id }
                        : { workspace_id: selected },
                );
                refresh();
            }}
        >
            {list.loading ? (
                <Skeleton />
            ) : list.error ? (
                <ErrorNotice message={list.error} />
            ) : !choices.length && !row.workspace_id ? (
                <p>Create a workspace first to share this instance.</p>
            ) : (
                <Label>
                    Move to
                    <NativeSelect
                        required
                        value={selected}
                        onChange={(e) => setSelected(e.target.value)}
                    >
                        <option value="">Select a destination</option>
                        {row.workspace_id && (
                            <option value="personal">
                                Personal ·{" "}
                                {displayName(user.name, user.username)}
                            </option>
                        )}
                        {choices.map((w) => (
                            <option key={w.id} value={w.id}>
                                {w.name}
                            </option>
                        ))}
                    </NativeSelect>
                </Label>
            )}
            {selected && (
                <p>
                    {selected === "personal"
                        ? "Members lose panel access."
                        : "Members will get their workspace permissions on this guest."}{" "}
                    {row.workspace_id && "Existing overrides are cleared. "}
                    Credentials inside the guest remain unchanged.
                </p>
            )}
        </Form>
    );
}

export function Assignment({ row, base, refresh, onClose }: Props) {
    const [kind, setKind] = useState(row.workspace_id ? "workspace" : "user");
    const [choice, choose] = useState<SearchResult | null>();
    const current =
        kind === "workspace" ? row.workspace_id : row.admin?.owner_id;
    return (
        <Form
            title="Change access"
            action="Update access"
            onClose={onClose}
            confirmation={row.name}
            disabled={choice === undefined}
            submit={async () => {
                if (choice === undefined) return;
                await api(
                    base,
                    "PUT",
                    choice && "owner" in choice
                        ? { workspace_id: choice.id }
                        : { owner_id: choice?.id ?? "" },
                );

                refresh();
            }}
        >
            <p>
                Assignment grants the owner root access. Workspace members get
                their configured permissions. Changing ownership clears
                overrides and leaves credentials inside the guest intact.
            </p>
            <Label>
                Assign to
                <NativeSelect
                    value={kind}
                    onChange={(e) => {
                        setKind(e.target.value);
                        choose(undefined);
                    }}
                >
                    <option value="user">User</option>
                    <option value="workspace">Workspace</option>
                </NativeSelect>
            </Label>
            {choice === undefined ? (
                <>
                    <MemberPicker
                        key={kind}
                        workspaces={kind === "workspace"}
                        onSelect={choose}
                        status={(item) =>
                            item.id === current ? "Current" : undefined
                        }
                    />
                    {(row.admin?.owner_id || row.workspace_id) && (
                        <Button
                            type="button"
                            className="text-button destructive"
                            onClick={() => choose(null)}
                        >
                            Remove access
                        </Button>
                    )}
                </>
            ) : (
                <SelectedMember
                    item={choice}
                    onChange={() => choose(undefined)}
                />
            )}
        </Form>
    );
}
