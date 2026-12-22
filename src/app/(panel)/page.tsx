"use client";
import { Invitations } from "@/components/workspaces/overview";
import { OverviewInstances } from "@/components/instances/list";
import { useAuth } from "@/lib/auth";
import { displayName } from "@/lib/api";
import { UserAvatar } from "@/components/user-avatar";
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
