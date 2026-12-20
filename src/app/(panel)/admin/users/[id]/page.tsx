"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { ArrowLeft, LoaderCircle, Mail, Pencil } from "lucide-react";
import { toast } from "sonner";
import { api, displayName } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import { date, useData } from "@/lib/data";
import {
    Confirm,
    ErrorNotice,
    PageHeader,
    Skeleton,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
    AccountEditor,
    Status,
    type Details,
    type MailResult,
} from "@/components/admin/account";
import { UserRoles } from "@/components/admin/user-roles";
import { UserSessions } from "@/components/admin/user-sessions";

export default function UserPage() {
    const { id } = useParams<{ id: string }>();
    const path = "/users/" + encodeURIComponent(id);
    const account = useData<Details>(/^\d+$/.test(id) ? path : null);

    return (
        <div className="admin-stack">
            <Link href="/admin/users" className="admin-tools muted w-fit">
                <ArrowLeft size={15} /> Users
            </Link>
            {!/^\d+$/.test(id) ? (
                <ErrorNotice message="Invalid account" />
            ) : account.error ? (
                <ErrorNotice message={account.error} retry={account.refresh} />
            ) : !account.data || account.data.id !== id ? (
                <Skeleton />
            ) : (
                <AccountDetails
                    key={id}
                    account={account.data}
                    refresh={account.refresh}
                />
            )}
        </div>
    );
}

function AccountDetails({
    account,
    refresh,
}: {
    account: Details;
    refresh: () => Promise<void>;
}) {
    const { access, user } = useAuth();
    const router = useRouter();
    const [editor, setEditor] = useState<
        "profile" | "delete" | "disable" | "enable" | "reset" | null
    >(null);
    const [resending, setResending] = useState(false);
    const [softDelete, setSoftDelete] = useState(false);
    const path = "/users/" + account.id;
    const self = user.id === account.id;
    const disabled = !!account.acc_disabled_at;
    const can = (bit: number) => account.can_manage && allowed(access, bit);
    const edit = can(41) || (!disabled && can(49));
    const showRoles = self || allowed(access, 32);
    const showSessions = !disabled && (can(45) || can(46));
    const send = account.needs_setup
        ? "Resend setup link"
        : account.email_verified_at
          ? "Send password reset"
          : "Resend verification";
    const name = displayName(account.name, account.username);

    const passwordReset = !account.needs_setup && !!account.email_verified_at;

    async function sendLink() {
        const result = await api<MailResult>(path + "/send-link", "POST");
        if (!result.email_queued)
            throw new Error("Email couldn’t be queued. Try again later.");
        toast.success("Email queued for " + account.email);
    }

    async function requestLink() {
        if (passwordReset) {
            setEditor("reset");
            return;
        }
        setResending(true);
        try {
            await sendLink();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setResending(false);
        }
    }

    return (
        <>
            <PageHeader title={name} actions={<Status account={account} />} />
            <div
                className={
                    showRoles || showSessions ? "admin-profile" : "admin-stack"
                }
            >
                <div className="admin-stack">
                    <section className="surface-panel admin-block">
                        <div className="admin-line">
                            <h2>Profile</h2>
                            {edit && (
                                <Button
                                    className="secondary"
                                    onClick={() => setEditor("profile")}
                                >
                                    <Pencil />
                                    Edit
                                </Button>
                            )}
                            {self && (
                                <Button asChild className="secondary">
                                    <Link href="/profile">My profile</Link>
                                </Button>
                            )}
                        </div>
                        <dl className="admin-facts">
                            <div>
                                <dt>Username</dt>
                                <dd>@{account.username}</dd>
                            </div>
                            <div>
                                <dt>Email</dt>
                                <dd>{account.email}</dd>
                            </div>
                            <div>
                                <dt>Created</dt>
                                <dd>{date(account.created_at)}</dd>
                            </div>
                            <div>
                                <dt>Email verified</dt>
                                <dd>
                                    {account.email_verified_at
                                        ? date(account.email_verified_at)
                                        : "Pending"}
                                </dd>
                            </div>
                            {account.acc_disabled_at && (
                                <div>
                                    <dt>Disabled</dt>
                                    <dd>{date(account.acc_disabled_at)}</dd>
                                </div>
                            )}
                        </dl>
                        {!self && !account.can_manage && (
                            <p className="muted">
                                Your role hierarchy or permissions limit this
                                profile to read-only access.
                            </p>
                        )}
                    </section>
                    {(can(44) ||
                        can(disabled ? 43 : 42) ||
                        (!disabled && can(48))) && (
                        <section className="surface-panel admin-block">
                            <h2>Account access</h2>
                            <div>
                                {!disabled && can(48) && (
                                    <div className="admin-line admin-record">
                                        <div>
                                            Email link
                                            <small>
                                                Replaces the previous verification link.
                                            </small>
                                        </div>
                                        <Button
                                            className="secondary"
                                            onClick={requestLink}
                                            disabled={resending}
                                        >
                                            {resending ? (
                                                <LoaderCircle className="spin" />
                                            ) : (
                                                <Mail />
                                            )}
                                            {send}
                                        </Button>
                                    </div>
                                )}
                                {can(disabled ? 43 : 42) && (
                                    <div className="admin-line admin-record">
                                        <div>
                                            Sign-in
                                            <small>
                                                {disabled
                                                    ? "Restore access to the account."
                                                    : "End sessions and block new sign-ins."}
                                            </small>
                                        </div>
                                        <Button
                                            className="secondary"
                                            onClick={() =>
                                                setEditor(
                                                    disabled
                                                        ? "enable"
                                                        : "disable",
                                                )
                                            }
                                        >
                                            {disabled ? "Enable" : "Disable"}
                                        </Button>
                                    </div>
                                )}
                                {can(44) && (
                                    <div className="admin-line admin-record">
                                        <div>
                                            Delete account
                                            <small>
                                                Remove access and unassign
                                                personal instances.
                                            </small>
                                        </div>
                                        <Button
                                            className="danger"
                                            onClick={() => {
                                                setSoftDelete(false);
                                                setEditor("delete");
                                            }}
                                        >
                                            Delete
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}
                </div>
                {(showRoles || showSessions) && (
                    <div className="admin-stack">
                        {showRoles && (
                            <UserRoles account={account} refresh={refresh} />
                        )}
                        {showSessions && <UserSessions account={account} />}
                    </div>
                )}
            </div>
            <AnimatePresence>
                {editor === "reset" &&
                    passwordReset &&
                    can(48) &&
                    !disabled && (
                        <Confirm
                            key="reset"
                            title="Send password reset email?"
                            description={`Send a reset link to ${account.email} for ${name}? It expires in 30 minutes and replaces any previous reset link.`}
                            action="Send reset link"
                            tone="primary"
                            onClose={() => setEditor(null)}
                            onConfirm={sendLink}
                        />
                    )}
                {editor === "profile" && (
                    <AccountEditor
                        key="profile"
                        account={account}
                        refresh={refresh}
                        onClose={() => setEditor(null)}
                    />
                )}
                {editor === "delete" && can(44) && (
                    <Confirm
                        key="delete"
                        title={"Delete " + name + "?"}
                        description="This ends all sessions and removes roles and workspace memberships. Personal instances stay on their vNodes without an owner."
                        confirmation={account.username}
                        action={
                            softDelete ? "Soft delete" : "Delete permanently"
                        }
                        onClose={() => setEditor(null)}
                        onConfirm={async () => {
                            await api(path, "DELETE", undefined, {
                                soft_delete: softDelete,
                            });
                            toast.success(
                                softDelete
                                    ? "Account soft deleted"
                                    : "Account permanently deleted",
                            );
                            router.replace("/admin/users");
                        }}
                    >
                        <div className="creation-option account-delete-option">
                            <Label className="guest-toggle">
                                Soft delete
                                <Switch
                                    checked={softDelete}
                                    onCheckedChange={setSoftDelete}
                                    aria-describedby="delete-mode-hint"
                                />
                            </Label>
                            <p
                                className="muted"
                                id="delete-mode-hint"
                                aria-live="polite"
                            >
                                {softDelete
                                    ? "Keep the account record and reserve the username and email."
                                    : "Permanently remove the account record and free up the username and email for reuse."}
                            </p>
                        </div>
                    </Confirm>
                )}
                {(editor === "disable" || editor === "enable") && (
                    <Confirm
                        key="access"
                        title={(disabled ? "Enable " : "Disable ") + name + "?"}
                        description={
                            disabled
                                ? "They’ll be able to sign in again once their email is verified. Previous sessions and links stay revoked."
                                : "All sessions and pending email links will be revoked. Roles and instances will be kept."
                        }
                        action={disabled ? "Enable account" : "Disable account"}
                        onClose={() => setEditor(null)}
                        onConfirm={async () => {
                            await api(path + "/" + editor, "POST");
                            toast.success(
                                disabled
                                    ? "Account enabled"
                                    : "Account disabled",
                            );
                            await refresh();
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
