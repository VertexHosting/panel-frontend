"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { ChevronRight, Layers3, Plus } from "lucide-react";
import { toast } from "sonner";
import { api, displayName } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import { date, useData } from "@/lib/data";
import { useTelemetry } from "@/lib/node-telemetry";
import {
    describe,
    inboxPath,
    type Workspace,
    type Invitation,
} from "@/lib/workspaces";
import { field } from "@/lib/instances";
import { PageHeader, ErrorNotice, Skeleton, Empty } from "../common";
import { Button } from "../ui/button";
import { Form, Text } from "../instances/forms";
import "../instances/instances.css";
import "./workspaces.css";

export function Invitations({ compact = false }: { compact?: boolean }) {
    const router = useRouter();
    const { access } = useAuth();
    const inbox = useTelemetry<Invitation[]>(inboxPath, 30000, true);
    const [busy, setBusy] = useState(false);
    const pending = inbox.data ?? [];
    async function respond(invitation: Invitation, accept: boolean) {
        setBusy(true);
        try {
            const id = await api<string>(
                inboxPath + "/" + invitation.id,
                accept ? "POST" : "DELETE",
            );
            await inbox.refresh();
            if (accept) router.push("/workspaces/" + id);
            else toast.success("Invitation declined");
        } catch (e) {
            toast.error((e as Error).message);
            void inbox.refresh();
        } finally {
            setBusy(false);
        }
    }
    if (inbox.error && !compact)
        return <ErrorNotice message={inbox.error} retry={inbox.refresh} />;
    if (!pending.length) return null;
    if (compact)
        return (
            <Link className="space-inbox" href="/workspaces">
                <Layers3 size={17} />
                {pending.length} workspace invitation
                {pending.length !== 1 ? "s" : ""}
                <ChevronRight size={16} />
            </Link>
        );
    return (
        <section className="guest-card">
            <h2>Invitations</h2>
            {pending.map((i) => (
                <div key={i.id} className="guest-bar">
                    <div className="space-copy">
                        <strong>{i.name}</strong>
                        <small>
                            Invited by {displayName(i.inviter_name, i.inviter)}
                            {i.inviter_name && " (@" + i.inviter + ")"}
                            {i.inviter !== i.owner &&
                                " · Owned by " +
                                    displayName(i.owner_name, i.owner)}
                            {" · Expires "}
                            {date(i.expires_at)}
                        </small>
                        <details>
                            <summary>Review access</summary>
                            <p>{describe(i.permissions)}</p>
                        </details>
                    </div>
                    <div className="guest-tools">
                        <Button
                            className="secondary"
                            disabled={busy}
                            onClick={() => respond(i, false)}
                        >
                            Decline
                        </Button>
                        {allowed(access, 145) ? (
                            <Button
                                disabled={busy}
                                onClick={() => respond(i, true)}
                            >
                                Accept
                            </Button>
                        ) : (
                            <small>Joining is disabled for your account.</small>
                        )}
                    </div>
                </div>
            ))}
        </section>
    );
}

export function Workspaces() {
    const { access } = useAuth();
    const router = useRouter();
    const [create, setCreate] = useState(false);
    const list = useData<Workspace[]>("/workspaces");
    return (
        <div className="guest spaces">
            <PageHeader
                title="Workspaces"
                actions={
                    allowed(access, 144) && (
                        <Button onClick={() => setCreate(true)}>
                            <Plus />
                            New workspace
                        </Button>
                    )
                }
            />
            <Invitations />
            {list.loading ? (
                <Skeleton />
            ) : list.error ? (
                <ErrorNotice message={list.error} retry={list.refresh} />
            ) : !list.data?.length ? (
                <Empty
                    title="No shared workspaces"
                    description="Create one to share instances, or accept an invitation here."
                    showIcon={false}
                />
            ) : (
                <div className="guest-list">
                    {list.data.map((w) => (
                        <Link
                            data-vp="workspace-card"
                            className="guest-item"
                            key={w.id}
                            href={"/workspaces/" + w.id}
                        >
                            <span className="guest-icon">
                                <Layers3 size={19} />
                            </span>
                            <span>
                                <strong>{w.name}</strong>
                                <small>
                                    {w.is_owner
                                        ? "Owner"
                                        : "Owned by " +
                                          displayName(w.owner_name, w.owner)}
                                </small>
                            </span>
                            <ChevronRight size={16} />
                        </Link>
                    ))}
                </div>
            )}
            <AnimatePresence>
                {create && (
                    <Form
                        title="New workspace"
                        icon={Layers3}
                        description="You’ll own this workspace. You can invite members and move instances into it later."
                        action="Create workspace"
                        onClose={() => setCreate(false)}
                        submit={async (form) => {
                            const w = await api<Workspace>(
                                "/workspaces",
                                "POST",
                                { name: field(form, "name") },
                            );
                            router.push("/workspaces/" + w.id);
                        }}
                    >
                        <Text
                            name="name"
                            label="Workspace name"
                            placeholder="Platform team"
                            required
                        />
                    </Form>
                )}
            </AnimatePresence>
        </div>
    );
}
