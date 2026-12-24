import { useState } from "react";
import {
    Crown,
    Ellipsis,
    MailX,
    ShieldCheck,
    SlidersHorizontal,
    UserMinus,
} from "lucide-react";
import { Permission } from "@/lib/permissions";
import { formatDate } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MemberSearchInput } from "@/features/users/member-search";
import { UserAvatar } from "@/features/users/user-avatar";
import { displayName, type UserIdentity } from "@/features/users/user";
import { useAuth } from "@/features/auth/session";
import {
    describe,
    has,
    includes,
    permissions,
    type Details,
    type Member,
    WorkspacePermission,
} from "./workspace";
import styles from "./members.module.css";

export type MemberAction = {
    kind: "edit" | "remove" | "cancel" | "overrides";
    member: Member;
};

const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function Identity({ user, self }: { user: UserIdentity; self: boolean }) {
    const { name, username } = user;
    const label = displayName(name, username);
    return (
        <div className={styles.identity}>
            <UserAvatar user={user} className={styles.initials} />
            <div>
                <strong>{label}</strong>
                {self && <span className={styles.self}>You</span>}
                {label !== "@" + username && <small>@{username}</small>}
            </div>
        </div>
    );
}

export function Members({
    data,
    show,
}: {
    data: Details;
    show: (action: MemberAction) => void;
}) {
    const { user, access } = useAuth();
    const { workspace, members, grantable, overrides } = data;
    const [search, setSearch] = useState("");
    const query = search.trim().replace(/^@+/, "").toLowerCase();
    const matches = (username: string, name?: string) =>
        username.toLowerCase().includes(query) ||
        !!name?.toLowerCase().includes(query);
    const ownerName =
        workspace.owner_name || (workspace.is_owner ? user.name : undefined);
    const showOwner = matches(workspace.owner, ownerName);
    const visible = members.filter((member) =>
        matches(member.username, member.name),
    );
    const active = visible.filter((member) => member.accepted_at);
    const pending = visible.filter((member) => !member.accepted_at);
    const count = active.length + Number(showOwner);
    const can = (bit: number) => has(workspace.permissions, bit);

    function memberRow(member: Member) {
        const self = member.user_id === user.id;
        const custom = overrides.filter(
            (entry) => entry.user_id === member.user_id,
        );
        const manageable =
            !self &&
            (workspace.is_owner ||
                (includes(grantable, member.permissions) &&
                    custom.every((entry) =>
                        includes(grantable, entry.allowed),
                    )));
        const count = permissions.filter(([bit]) =>
            has(member.permissions, bit),
        ).length;
        const actions = member.accepted_at
            ? ([
                  {
                      kind: "edit",
                      label: "Edit permissions",
                      icon: ShieldCheck,
                      bit: WorkspacePermission.EditMembers,
                  },
                  {
                      kind: "overrides",
                      label: "Instance overrides",
                      icon: SlidersHorizontal,
                      bit: WorkspacePermission.EditInstanceOverrides,
                  },
                  {
                      kind: "remove",
                      label: "Remove member",
                      icon: UserMinus,
                      bit: WorkspacePermission.RemoveMembers,
                  },
              ] as const)
            : ([
                  {
                      kind: "cancel",
                      label: "Revoke invitation",
                      icon: MailX,
                      bit: WorkspacePermission.InviteMembers,
                  },
              ] as const);
        const available = manageable
            ? actions.filter(
                  ({ bit }) =>
                      can(bit) &&
                      (bit !== WorkspacePermission.EditInstanceOverrides ||
                          has(
                              access.effective_instance_permissions ?? "0",
                              Permission.InstancesView,
                          )),
              )
            : [];
        const timestamp = member.accepted_at ?? member.expires_at;
        return (
            <li className={styles.person} key={member.id}>
                <Identity user={self ? user : member} self={self} />
                <details className={styles.access}>
                    <summary>
                        {count} {count === 1 ? "permission" : "permissions"}
                        {custom.length > 0 &&
                            " · " +
                                custom.length +
                                (custom.length === 1
                                    ? " override"
                                    : " overrides")}
                    </summary>
                    <p>{describe(member.permissions)}</p>
                </details>
                <small className={styles.date}>
                    {member.accepted_at ? "Joined " : "Expires "}
                    <time dateTime={timestamp} title={formatDate(timestamp)}>
                        {shortDate.format(new Date(timestamp))}
                    </time>
                </small>
                {available.length > 0 && (
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <Button
                                className="icon-button"
                                aria-label={
                                    "Actions for " +
                                    displayName(member.name, member.username)
                                }
                            >
                                <Ellipsis />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            className="menu-content"
                            align="end"
                            sideOffset={5}
                        >
                            {available.map(({ kind, label, icon: Icon }) => (
                                <DropdownMenuItem
                                    key={kind}
                                    className={
                                        kind === "remove" || kind === "cancel"
                                            ? "menu-item destructive"
                                            : "menu-item"
                                    }
                                    onSelect={() => show({ kind, member })}
                                >
                                    <Icon /> {label}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </li>
        );
    }

    return (
        <div className={styles.people}>
            {(members.length > 0 || search) && (
                <MemberSearchInput
                    aria-label="Search workspace members and pending invitations"
                    placeholder="Search by name or username"
                    value={search}
                    onChange={setSearch}
                />
            )}
            {!showOwner && !visible.length && (
                <p className="muted" role="status">
                    No members or pending invitations match this search.
                </p>
            )}
            {count > 0 && (
                <section>
                    <h2>
                        Members <span>{count}</span>
                    </h2>
                    <ul>
                        {showOwner && (
                            <li className={styles.person}>
                                <Identity
                                    user={
                                        workspace.is_owner
                                            ? user
                                            : {
                                                  name: ownerName ?? "",
                                                  username: workspace.owner,
                                                  profile_picture_url:
                                                      workspace.owner_profile_picture_url,
                                              }
                                    }
                                    self={workspace.is_owner}
                                />
                                <span className={styles.owner}>
                                    <Crown size={15} /> Owner · Full access
                                </span>
                                {workspace.created_at && (
                                    <small className={styles.date}>
                                        Created{" "}
                                        <time
                                            dateTime={workspace.created_at}
                                            title={formatDate(
                                                workspace.created_at,
                                            )}
                                        >
                                            {shortDate.format(
                                                new Date(workspace.created_at),
                                            )}
                                        </time>
                                    </small>
                                )}
                            </li>
                        )}
                        {active.map(memberRow)}
                    </ul>
                </section>
            )}
            {pending.length > 0 && (
                <section>
                    <h2>
                        Pending invitations <span>{pending.length}</span>
                    </h2>
                    <ul>{pending.map(memberRow)}</ul>
                </section>
            )}
        </div>
    );
}
