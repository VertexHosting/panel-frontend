"use client";

import Link from "next/link";
import { Popover } from "radix-ui";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { formatDate } from "@/lib/format-date";
import { Skeleton, ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import { displayName, type UserIdentity } from "./user";
import { UserAvatar } from "./user-avatar";

export type ProfileMember = UserIdentity & {
    user_id: string;
    assigned_at?: string;
};
export function memberLabel({
    name,
    username,
}: {
    name: string;
    username: string;
}) {
    return name ? name + " (@" + username + ")" : "@" + username;
}

export function MemberProfileCard({ member }: { member: ProfileMember }) {
    const label = memberLabel(member);
    return (
        <Popover.Root>
            <Popover.Trigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    className="member-profile-card"
                    aria-label={`View profile for ${label}`}
                >
                    <UserAvatar user={member} className="member-avatar" />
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
    );
}

function MemberProfile({ member }: { member: ProfileMember }) {
    const { access } = useAuth();
    const roles = useApiData<{ id: string; name: string; kind: string }[]>(
        hasPermission(access, Permission.MembersViewRoles)
            ? `/users/${member.user_id}/roles`
            : null,
    );
    return (
        <>
            <div className="member-profile-heading">
                <UserAvatar user={member} className="member-avatar" />
                <div>
                    <strong>{displayName(member.name, member.username)}</strong>
                    {member.name && <p className="muted">@{member.username}</p>}
                </div>
            </div>
            {member.assigned_at && (
                <p className="member-assignment-date muted">
                    Role assigned{" "}
                    <time dateTime={member.assigned_at}>
                        {formatDate(member.assigned_at)}
                    </time>
                </p>
            )}
            {hasPermission(access, Permission.MembersViewRoles) && (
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
            {hasPermission(access, Permission.UsersView) && (
                <Link
                    className="member-open-account"
                    href={"/admin/users/" + member.user_id}
                >
                    View account <ArrowUpRight size={14} />
                </Link>
            )}
        </>
    );
}
