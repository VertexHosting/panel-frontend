"use client";
import { Invitations } from "@/components/workspaces/overview";
import { OverviewInstances } from "@/components/instances/list";
import { useAuth } from "@/lib/auth";
import { displayName } from "@/lib/api";
export default function WorkspacePage() {
    const { user } = useAuth();
    return (
        <>
            <header className="page-header personal-heading">
                <div>
                    <span className="identity-avatar" aria-hidden="true">
                        {(user.name.trim() || user.username)
                            .slice(0, 1)
                            .toUpperCase()}
                    </span>
                    <h1>{displayName(user.name, user.username)}</h1>
                </div>
            </header>
            <Invitations compact />
            <OverviewInstances />
        </>
    );
}
