"use client";

import { useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FormDialog } from "@/components/forms/form-dialog";
import { useAuth } from "@/features/auth/session";
import type { User } from "./user";
import "@/features/instances/instances.css";
import "@/app/styles/admin.css";

export type Account = User & {
    email_verified_at: string | null;
    acc_disabled_at: string | null;
    created_at: string;
    needs_setup: boolean;
};

export type Details = Account & {
    can_manage: boolean;
    can_manage_roles: boolean;
};

export type MailResult = { id: string; email_queued: boolean | null };

export function Status({ account }: { account: Account }) {
    const disabled = !!account.acc_disabled_at;
    const pending = !account.email_verified_at;
    return (
        <span
            className="admin-status"
            data-state={disabled ? "disabled" : pending ? "pending" : "active"}
        >
            {disabled
                ? "Disabled"
                : account.needs_setup
                  ? "Setup pending"
                  : pending
                    ? "Unverified"
                    : "Active"}
        </span>
    );
}

export function AccountEditor({
    account,
    onClose,
    refresh,
}: {
    account?: Details;
    onClose: () => void;
    refresh?: () => Promise<void>;
}) {
    const router = useRouter();
    const { access } = useAuth();
    const profile =
        !account || hasPermission(access, Permission.UsersUpdateProfile);
    const email =
        !account ||
        (!account.acc_disabled_at &&
            hasPermission(access, Permission.UsersChangeEmail));
    const [manual, setManual] = useState(false);
    const [address, setAddress] = useState(account?.email ?? "");
    const changingEmail = !!account && address.trim() !== account.email;

    async function submit(form: FormData) {
        const input = Object.fromEntries(form);
        if (account) {
            if (!changingEmail) delete input.email;
            if (input.name === account.name) delete input.name;
            if (input.username === account.username) delete input.username;
            if (!Object.keys(input).length) return;
        }
        const result = await api<MailResult>(
            account ? "/users/" + account.id : "/users",
            account ? "PATCH" : "POST",
            input,
        );
        if (result.email_queued === false)
            toast.error(
                "Account saved, but the email couldn’t be queued. Try sending a new link.",
            );
        else if (!account)
            toast.success(
                manual
                    ? "Account created. Verification email queued."
                    : "Account created. Setup email queued.",
            );
        else
            toast.success(
                changingEmail
                    ? "Email changed. Verification required."
                    : "Profile updated",
            );
        if (account) await refresh?.();
        else router.push("/admin/users/" + result.id);
    }

    return (
        <FormDialog
            title={account ? "Edit profile" : "Create user"}
            icon={account ? undefined : UserPlus}
            action={
                account
                    ? "Save changes"
                    : manual
                      ? "Create user"
                      : "Create and invite"
            }
            submit={submit}
            onClose={onClose}
            confirmation={changingEmail ? account.username : undefined}
        >
            {profile && (
                <div className={account ? "admin-stack" : "creation-pair"}>
                    <Label>
                        Name
                        <Input
                            required
                            name="name"
                            placeholder="Alex Morgan"
                            autoComplete="off"
                            minLength={3}
                            maxLength={200}
                            defaultValue={account?.name}
                        />
                    </Label>
                    <Label>
                        Username
                        <Input
                            required
                            name="username"
                            placeholder="alexm"
                            autoComplete="off"
                            minLength={2}
                            maxLength={100}
                            defaultValue={account?.username}
                        />
                    </Label>
                </div>
            )}
            {email && (
                <Label>
                    Email
                    <Input
                        required
                        name="email"
                        placeholder="alex@example.com"
                        autoComplete="off"
                        type="email"
                        maxLength={254}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                    />
                </Label>
            )}
            {changingEmail && (
                <p className="muted">
                    Changing the email signs out all devices and cancels
                    outstanding links. The new address must be verified before
                    sign-in.
                </p>
            )}
            {!account && (
                <div className="creation-option">
                    <Label className="guest-toggle">
                        Set password manually
                        <Switch
                            checked={manual}
                            onCheckedChange={setManual}
                            aria-describedby="account-setup-hint"
                        />
                    </Label>
                    <p className="muted" id="account-setup-hint">
                        {manual
                            ? "They’ll need to verify their email before signing in."
                            : "We’ll email a link to verify their address and choose a password. It expires in 24 hours."}
                    </p>
                    {manual && (
                        <Label>
                            Initial password
                            <Input
                                required
                                name="password"
                                autoComplete="new-password"
                                type="password"
                                placeholder="At least 15 characters"
                                minLength={15}
                                maxLength={1024}
                            />
                        </Label>
                    )}
                </div>
            )}
        </FormDialog>
    );
}
