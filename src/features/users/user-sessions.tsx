"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { formatDate } from "@/lib/format-date";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { useAuth } from "@/features/auth/session";
import type { Session } from "./user";
import type { Details } from "./account";

export function UserSessions({ account }: { account: Details }) {
    const { access } = useAuth();
    const canView = hasPermission(access, Permission.SessionsViewAny);
    const canRevoke = hasPermission(access, Permission.SessionsRevokeAny);
    const path = "/users/" + account.id + "/sessions";
    const sessions = useApiData<Session[]>(canView ? path : null);
    const [target, setTarget] = useState<Session | "all" | null>(null);

    return (
        <section className="surface-panel admin-block">
            <div className="admin-line">
                <h2>Active sessions</h2>
                {canRevoke && (!canView || !!sessions.data?.length) && (
                    <Button
                        className="secondary"
                        onClick={() => setTarget("all")}
                    >
                        Sign out all
                    </Button>
                )}
            </div>
            {canView && sessions.loading && <Skeleton />}
            {canView && sessions.error && (
                <ErrorNotice
                    message={sessions.error}
                    retry={sessions.refresh}
                />
            )}
            {canView &&
                sessions.data &&
                (!sessions.data.length ? (
                    <p className="muted">No active sessions</p>
                ) : (
                    <div>
                        {sessions.data.map((session) => (
                            <div
                                className="admin-line admin-record"
                                key={session.id}
                            >
                                <div>
                                    <strong>
                                        {session.created_from_ip ??
                                            "Unknown IP"}
                                    </strong>
                                    <small>
                                        {session.created_from_user_agent ??
                                            "Unknown device"}
                                    </small>
                                    <small>
                                        Last active{" "}
                                        {formatDate(session.last_used_at)}
                                    </small>
                                </div>
                                {canRevoke && (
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
                ))}
            <AnimatePresence>
                {target && (
                    <Confirm
                        title={
                            target === "all"
                                ? "Sign out all devices?"
                                : "Sign out this device?"
                        }
                        description={
                            account.name +
                            " will need to sign in again " +
                            (target === "all"
                                ? "on every device."
                                : "on this device.")
                        }
                        action="Sign out"
                        onClose={() => setTarget(null)}
                        onConfirm={async () => {
                            await api(
                                target === "all"
                                    ? path
                                    : path + "/" + target.id,
                                "DELETE",
                            );
                            toast.success(
                                target === "all"
                                    ? "All sessions revoked"
                                    : "Session revoked",
                            );
                            await sessions.refresh();
                        }}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
