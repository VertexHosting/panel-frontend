"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Monitor } from "lucide-react";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { formatDate } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Skeleton, ErrorNotice, Badge, Empty } from "@/components/feedback";
import { Confirm } from "@/components/dialogs";
import type { Session } from "@/features/users/user";
import { useAuth } from "./session";

export function Sessions({ onSignedOut }: { onSignedOut: () => void }) {
    const { access } = useAuth();
    const sessions = useApiData<Session[]>(
        hasPermission(access, Permission.SessionsViewOwn)
            ? "/me/sessions"
            : null,
    );
    const [target, setTarget] = useState<Session | "all" | null>(null);
    if (!hasPermission(access, Permission.SessionsViewOwn))
        return (
            <ErrorNotice message="You don’t have permission to view sessions." />
        );
    return (
        <>
            <PageHeader
                title="Active sessions"
                actions={
                    hasPermission(access, Permission.SessionsRevokeAllOwn) &&
                    sessions.data?.length ? (
                        <Button
                            className="secondary"
                            onClick={() => setTarget("all")}
                        >
                            Sign out all devices
                        </Button>
                    ) : undefined
                }
            />
            {sessions.loading ? (
                <Skeleton />
            ) : sessions.error ? (
                <ErrorNotice
                    message={sessions.error}
                    retry={sessions.refresh}
                />
            ) : sessions.data?.length ? (
                <div className="settings-group">
                    {sessions.data.map((session) => (
                        <div className="session-row" key={session.id}>
                            <Monitor size={20} />
                            <div className="session-info">
                                <strong>
                                    {session.created_from_user_agent ??
                                        "Unknown device"}
                                </strong>
                                <p className="muted">
                                    {session.created_from_ip ??
                                        "Unknown location"}{" "}
                                    · Last active{" "}
                                    {formatDate(session.last_used_at)}
                                </p>
                                {session.current && <Badge>This device</Badge>}
                            </div>
                            {hasPermission(
                                access,
                                Permission.SessionsRevokeOwn,
                            ) && (
                                <Button
                                    className="secondary"
                                    onClick={() => setTarget(session)}
                                >
                                    Sign out
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <Empty
                    title="No active sessions"
                    description="Your signed-in devices will appear here."
                />
            )}
            <AnimatePresence propagate>
                {target && (
                    <Confirm
                        title={
                            target === "all"
                                ? "Sign out all devices?"
                                : "Sign out this device?"
                        }
                        description={
                            target === "all"
                                ? "You’ll need to sign in again on every device, including this one."
                                : "This session will no longer have access to your account."
                        }
                        action="Sign out"
                        onClose={() => setTarget(null)}
                        onConfirm={async () => {
                            await api(
                                target === "all"
                                    ? "/me/sessions"
                                    : `/me/sessions/${target.id}`,
                                "DELETE",
                            );
                            if (target === "all" || target.current)
                                onSignedOut();
                            else {
                                await sessions.refresh();
                                toast.success("Session signed out.");
                            }
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
