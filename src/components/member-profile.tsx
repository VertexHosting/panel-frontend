"use client";
import Link from "next/link";
import { Popover } from "radix-ui";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { displayName } from "@/lib/api";
import { useAuth, allowed } from "@/lib/auth";
import { useData, date } from "@/lib/data";
import { Skeleton, ErrorNotice } from "./common";
import { initials } from "./member-search";
import { Button } from "./ui/button";

export type ProfileMember = {
    user_id: string;
    name: string;
    username: string;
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
    );
}

function MemberProfile({ member }: { member: ProfileMember }) {
    const { access } = useAuth();
    const roles = useData<{ id: string; name: string; kind: string }[]>(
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
            {member.assigned_at && (
                <p className="member-assignment-date muted">
                    Role assigned{" "}
                    <time dateTime={member.assigned_at}>
                        {date(member.assigned_at)}
                    </time>
                </p>
            )}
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
            {allowed(access, 40) && (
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
