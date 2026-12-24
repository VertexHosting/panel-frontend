"use client";

import { Invitations } from "@/features/workspaces/workspace-list";
import { OverviewInstances } from "@/features/instances/instance-list";
import { useAuth } from "@/features/auth/session";
import { displayName } from "@/features/users/user";
import { UserAvatar } from "@/features/users/user-avatar";

export default function WorkspacePage() {
    const { user } = useAuth();
    return (
        <>
            <header className="page-header personal-heading">
                <div>
                    <UserAvatar user={user} className="identity-avatar" />
                    <h1>{displayName(user.name, user.username)}</h1>
                </div>
            </header>
            <Invitations compact />
            <OverviewInstances />
        </>
    );
}
