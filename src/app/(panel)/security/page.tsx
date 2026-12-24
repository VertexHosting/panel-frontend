"use client";

import { useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { KeyRound, Mail, Trash2, ChevronRight } from "lucide-react";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { AccountForm } from "@/components/forms/account-form";
import { Dialog } from "@/components/dialogs";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { ApiKeys } from "@/features/api-keys/api-keys";
import { useAuth } from "@/features/auth/session";

const currentPassword = {
    name: "current_password",
    label: "Current password",
    type: "current-password",
} as const;
const titles = {
    password: "Change password",
    email: "Change email",
    delete: "Delete account",
};
type Setting = keyof typeof titles;

export default function SecurityPage() {
    const { user, access } = useAuth();
    const [editing, setEditing] = useState<Setting | null>(null);
    return (
        <>
            <PageHeader title="Security" />
            <section className="account-group">
                <h2>Sign-in and recovery</h2>
                <div className="settings-group">
                    {hasPermission(
                        access,
                        Permission.ProfileChangePassword,
                    ) && (
                        <Button
                            className="settings-disclosure"
                            onClick={() => setEditing("password")}
                        >
                            <span className="settings-glyph">
                                <KeyRound size={19} />
                            </span>
                            <span>
                                <strong>Password</strong>
                                <small>Update your sign-in password</small>
                            </span>
                            <ChevronRight size={17} />
                        </Button>
                    )}
                    {hasPermission(access, Permission.ProfileChangeEmail) && (
                        <Button
                            className="settings-disclosure"
                            onClick={() => setEditing("email")}
                        >
                            <span className="settings-glyph">
                                <Mail size={19} />
                            </span>
                            <span>
                                <strong>Email address</strong>
                                <small>{user.email}</small>
                            </span>
                            <ChevronRight size={17} />
                        </Button>
                    )}
                </div>
            </section>
            <ApiKeys />
            {hasPermission(access, Permission.ProfileDelete) && (
                <section className="account-group">
                    <h2>Account</h2>
                    <div className="settings-group">
                        <Button
                            className="settings-disclosure destructive"
                            onClick={() => setEditing("delete")}
                        >
                            <span className="settings-glyph">
                                <Trash2 size={19} />
                            </span>
                            <span>
                                <strong>Delete account</strong>
                                <small>Permanently remove your account</small>
                            </span>
                            <ChevronRight size={17} />
                        </Button>
                    </div>
                </section>
            )}
            <AnimatePresence propagate>
                {editing && (
                    <Dialog
                        title={titles[editing]}
                        onClose={() => setEditing(null)}
                    >
                        <SecurityForm key={editing} setting={editing} />
                    </Dialog>
                )}
            </AnimatePresence>
        </>
    );
}

function SecurityForm({ setting }: { setting: Setting }) {
    const router = useRouter();
    const { signOut } = useAuth();
    function returnToLogin() {
        signOut();
        router.replace("/login");
    }
    const action = titles[setting];

    if (setting === "password") {
        return (
            <AccountForm
                action={action}
                fields={[
                    currentPassword,
                    {
                        name: "new_password",
                        label: "New password",
                        type: "new-password",
                    },
                ]}
                hint="Use at least 15 characters. Changing your password signs out all devices and revokes your API keys."
                confirm={() => ({
                    title: "Change your password?",
                    description:
                        "All devices will sign out and API keys will be revoked. You’ll need to sign in again with your new password.",
                })}
                submit={async (values) => {
                    await api("/me/password", "PUT", values);
                    returnToLogin();
                }}
            />
        );
    }
    if (setting === "email") {
        return (
            <AccountForm
                action={action}
                fields={[
                    { name: "email", label: "New email", type: "email" },
                    currentPassword,
                ]}
                hint="We’ll send a confirmation link to your new email address. Confirming it signs out all devices and revokes your API keys."
                confirm={() => ({
                    title: "Change your email?",
                    description:
                        "We’ll send a confirmation link to your new email address.",
                })}
                submit={(values) => api<string>("/me/email", "POST", values)}
            />
        );
    }
    return (
        <AccountForm
            danger
            action={action}
            fields={[currentPassword]}
            confirm={() => ({
                title: "Delete your account?",
                description:
                    "Your account will be permanently deleted. This cannot be undone.",
            })}
            submit={async (values) => {
                await api("/me", "DELETE", values);
                returnToLogin();
            }}
        />
    );
}
