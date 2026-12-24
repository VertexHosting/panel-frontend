"use client";

import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { AccountForm } from "@/components/forms/account-form";
import { PageHeader } from "@/components/page-header";
import { Switch } from "@/components/ui/switch";
import type { User } from "@/features/users/user";
import { useAuth } from "@/features/auth/session";
import { UserAvatar } from "@/features/users/user-avatar";

export default function ProfilePage() {
    const { user, access, setUser } = useAuth();
    const fields = [];
    if (hasPermission(access, Permission.ProfileUpdateName))
        fields.push({ name: "name", label: "Name" });
    if (hasPermission(access, Permission.ProfileUpdateUsername))
        fields.push({ name: "username", label: "Username" });

    async function saveProfile(values: Record<string, string>) {
        const profile = await api<User>("/me", "PATCH", values);
        setUser(profile);
        toast.success("Profile saved.");
    }

    return (
        <>
            <PageHeader title="Profile" />
            <ProfileCard />
            {fields.length > 0 && (
                <section className="account-group">
                    <h2>Personal details</h2>
                    <AccountForm
                        key={user.id}
                        action="Save changes"
                        initial={{ name: user.name, username: user.username }}
                        fields={fields}
                        requireChanges
                        submit={saveProfile}
                    />
                </section>
            )}
        </>
    );
}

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
