"use client";
import { useEffect, useState } from "react";
import { api, displayName, type User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import type { Workspace } from "@/lib/workspaces";
import type { GuestContext } from "@/lib/instances";
import { Form } from "./forms";
import { ErrorNotice, Skeleton } from "../common";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { NativeSelect } from "../ui/native-select";

type Props = GuestContext & { onClose: () => void };
type Destination = Pick<Workspace, "id" | "name" | "owner" | "owner_name">;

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
    const [q, setQ] = useState("");
    const [search, setSearch] = useState("");
    const [choice, choose] = useState<{
        name: string;
        body: { owner_id: string } | { workspace_id: string };
    }>();
    useEffect(() => {
        const timer = setTimeout(() => setSearch(q.trim()), 250);
        return () => clearTimeout(timer);
    }, [q]);
    const term =
        search.length > 1 && search === q.trim()
            ? encodeURIComponent(search)
            : "";
    const users = useData<{ users: User[] }>(
        term && kind === "user" ? "/users/lookup?limit=8&q=" + term : null,
    );
    const spaces = useData<Destination[]>(
        term && kind === "workspace" ? "/workspaces/lookup?q=" + term : null,
    );
    const results = kind === "user" ? users : spaces;
    const matches =
        kind === "user"
            ? users.data?.users.map((u) => ({
                  name: displayName(u.name, u.username) + " · " + u.email,
                  body: { owner_id: u.id },
              }))
            : spaces.data?.map((w) => ({
                  name:
                      w.name +
                      " · " +
                      displayName(w.owner_name, w.owner) +
                      (w.owner_name ? " (@" + w.owner + ")" : ""),
                  body: { workspace_id: w.id },
              }));
    return (
        <Form
            title="Change access"
            action="Update access"
            onClose={onClose}
            confirmation={row.name}
            disabled={!choice}
            submit={async () => {
                if (!choice) return;
                await api(base, "PUT", choice.body);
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
                        setQ("");
                        setSearch("");
                    }}
                >
                    <option value="user">User</option>
                    <option value="workspace">Workspace</option>
                </NativeSelect>
            </Label>
            <Label>
                {kind === "user"
                    ? "Username or email"
                    : "Workspace name or owner username"}
                <Input
                    value={q}
                    type="search"
                    autoComplete="off"
                    onChange={(e) => {
                        setQ(e.target.value);
                        choose(undefined);
                    }}
                />
            </Label>
            {term && results.error && <ErrorNotice message={results.error} />}
            {term && results.loading && <small>Searching…</small>}
            {term &&
                matches?.map((item) => (
                    <Button
                        type="button"
                        className="secondary"
                        key={
                            "owner_id" in item.body
                                ? item.body.owner_id
                                : item.body.workspace_id
                        }
                        onClick={() => choose(item)}
                    >
                        {item.name}
                    </Button>
                ))}
            {term && matches && !matches.length && <small>No matches</small>}
            {(row.admin?.owner_id || row.workspace_id) && (
                <Button
                    type="button"
                    className="secondary"
                    onClick={() =>
                        choose({
                            name: "Leave unassigned",
                            body: { owner_id: "" },
                        })
                    }
                >
                    Remove access
                </Button>
            )}
            {choice && <strong>{choice.name}</strong>}
        </Form>
    );
}
