"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, type User } from "@/lib/api";
import { useAdvanced } from "@/lib/instances";
import { AccountForm } from "./account-form";
import { ApiKeys } from "./api-keys";
import { Sessions } from "./sessions";
import { useAuth, allowed } from "@/lib/auth";
import { AnimatePresence } from "motion/react";
import { KeyRound, Mail, Trash2, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, PageHeader } from "./common";
import { Switch } from "./ui/switch";
import { UserAvatar } from "./user-avatar";

function ProfileCard() {
    const { user, setUser } = useAuth();
    const [saving, setSaving] = useState<boolean | null>(null);
    const [unavailable, setUnavailable] = useState(false);

    async function updateGravatar(enabled: boolean) {
        setSaving(enabled);
        try {
            const profile = await api<User>("/me", "PATCH", {
                use_gravatar: enabled,
            });
            setUser(profile);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Couldn’t save your photo preference.",
            );
        } finally {
            setSaving(null);
        }
    }

    return (
        <section className="identity-card">
            <div className="identity-summary">
                <UserAvatar
                    className="identity-avatar"
                    user={user}
                    onUnavailable={setUnavailable}
                />
                <div>
                    <strong>{user.name}</strong>
                    <p>@{user.username}</p>
                    <small>{user.email}</small>
                </div>
            </div>
            {typeof user.use_gravatar === "boolean" && (
                <div className="settings-row">
                    <div>
                        <h2 id="use-gravatar">Use Gravatar</h2>
                        <p id="gravatar-info" className="muted">
                            Show the photo linked to your email. This shares a
                            hash of your email with Gravatar and other panel
                            users.
                        </p>
                        {user.use_gravatar &&
                            (unavailable || !user.profile_picture_url) && (
                                <p role="status">
                                    Couldn’t load your Gravatar. Your initials
                                    are shown instead.
                                </p>
                            )}
                    </div>
                    <Switch
                        aria-labelledby="use-gravatar"
                        aria-describedby="gravatar-info"
                        checked={saving ?? user.use_gravatar}
                        disabled={saving !== null}
                        onCheckedChange={updateGravatar}
                    />
                </div>
            )}
        </section>
    );
}

export function ProfileSettings() {
    const { user, access, setUser } = useAuth();
    return (
        <>
            <PageHeader title="Profile" />
            <ProfileCard />
            {(allowed(access, 2) || allowed(access, 3)) && (
                <section className="account-group">
                    <h2>Personal details</h2>
                    <AccountForm
                        key={user.id}
                        initial={{
                            name: user.name,
                            username: user.username,
                        }}
                        spec={{
                            title: "Save changes",
                            path: "/me",
                            method: "PATCH",
                            fields: [
                                ...(allowed(access, 2)
                                    ? [{ key: "name", label: "Name" }]
                                    : []),
                                ...(allowed(access, 3)
                                    ? [
                                          {
                                              key: "username",
                                              label: "Username",
                                          },
                                      ]
                                    : []),
                            ],
                        }}
                        onUser={setUser}
                    />
                </section>
            )}
        </>
    );
}
export function SecuritySettings() {
    const { user, access, signOut } = useAuth();
    const [editing, setEditing] = useState<
        "password" | "email" | "delete" | null
    >(null);
    const spec =
        editing === "password"
            ? {
                  title: "Change password",
                  path: "/me/password",
                  method: "PUT",
                  fields: [
                      {
                          key: "current_password",
                          label: "Current password",
                          type: "password",
                      },
                      {
                          key: "new_password",
                          label: "New password",
                          type: "password",
                      },
                  ],
                  hint: "Use at least 15 characters. Changing your password signs out all devices and revokes your API keys.",
              }
            : editing === "email"
              ? {
                    title: "Change email",
                    path: "/me/email",
                    fields: [
                        { key: "email", label: "New email", type: "email" },
                        {
                            key: "current_password",
                            label: "Current password",
                            type: "password",
                        },
                    ],
                    hint: "We’ll send a confirmation link to your new email address. Confirming it signs out all devices and revokes your API keys.",
                }
              : {
                    title: "Delete account",
                    path: "/me",
                    method: "DELETE",
                    danger: true,
                    fields: [
                        {
                            key: "current_password",
                            label: "Current password",
                            type: "password",
                        },
                    ],
                };
    return (
        <>
            <PageHeader title="Security" />
            <section className="account-group">
                <h2>Sign-in and recovery</h2>
                <div className="settings-group">
                    {allowed(access, 5) && (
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
                    {allowed(access, 4) && (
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
            {allowed(access, 6) && (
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
                    <Dialog title={spec.title} onClose={() => setEditing(null)}>
                        <AccountForm
                            key={editing}
                            spec={spec}
                            onSignedOut={signOut}
                        />
                    </Dialog>
                )}
            </AnimatePresence>
        </>
    );
}
export function SessionSettings() {
    const { signOut } = useAuth();
    return <Sessions onSignedOut={signOut} />;
}
export function Preferences() {
    const [advanced, setAdvanced] = useAdvanced();
    const [reduced, setReduced] = useState(false);
    useEffect(() => {
        setReduced(localStorage.getItem("vertex-reduce-motion") === "true");
    }, []);
    return (
        <>
            <PageHeader
                title="Preferences"
                description="Settings for this browser."
            />
            <div className="settings-group">
                <section className="settings-row">
                    <div>
                        <h2 id="advanced-controls">
                            Advanced instance controls
                        </h2>
                        <p className="muted">
                            Show the guest shell, logs, agent tools, technical
                            details and extra file actions.
                        </p>
                    </div>
                    <Switch
                        aria-labelledby="advanced-controls"
                        checked={advanced}
                        onCheckedChange={setAdvanced}
                    />
                </section>
                <section className="settings-row">
                    <div>
                        <h2 id="reduce-motion">Reduce motion</h2>
                        <p className="muted">
                            Limit interface animations. Your system preference
                            is always respected.
                        </p>
                    </div>
                    <Switch
                        aria-labelledby="reduce-motion"
                        checked={reduced}
                        onCheckedChange={(checked) => {
                            setReduced(checked);
                            localStorage.setItem(
                                "vertex-reduce-motion",
                                String(checked),
                            );
                            window.dispatchEvent(
                                new Event("vertex-motion-change"),
                            );
                            document.documentElement.dataset.reduceMotion =
                                String(checked);
                        }}
                    />
                </section>
            </div>
        </>
    );
}
