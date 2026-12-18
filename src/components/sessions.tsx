"use client";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

import { useState } from "react";
import { Monitor } from "lucide-react";
import { api, type Session } from "@/lib/api";
import { useAuth, allowed } from "@/lib/auth";
import { useData, date } from "@/lib/data";
import {
    PageHeader,
    Skeleton,
    ErrorNotice,
    Badge,
    Empty,
    Confirm,
} from "./common";
export function Sessions({ onSignedOut }: { onSignedOut: () => void }) {
    const { access } = useAuth();
    const sessions = useData<Session[]>(
        allowed(access, 7) ? "/me/sessions" : null,
    );
    const [target, setTarget] = useState<Session | "all" | null>(null);
    if (!allowed(access, 7))
        return (
            <ErrorNotice message="You don’t have permission to view sessions." />
        );
    return (
        <>
            <PageHeader
                title="Active sessions"
                actions={
                    allowed(access, 9) && sessions.data?.length ? (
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
                                    · Last active {date(session.last_used_at)}
                                </p>
                                {session.current && <Badge>This device</Badge>}
                            </div>
                            {allowed(access, 8) && (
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
