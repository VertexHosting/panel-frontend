"use client";

import { useRouter } from "nextjs-toploader/app";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { AccountForm } from "@/components/forms/account-form";
import { AuthScreen, VerificationLinks } from "@/features/auth/auth-screen";
import { useEmailToken } from "@/features/auth/use-email-token";

export default function SetupPage() {
    const token = useEmailToken();
    const router = useRouter();

    async function setPassword({ password }: Record<string, string>) {
        await api("/auth/setup", "POST", { token, password });
        toast.success("Account ready. You can now sign in.");
        router.replace("/login");
    }

    return (
        <AuthScreen title="Set up your account" links={<VerificationLinks />}>
            {token ? (
                <AccountForm
                    action="Set up your account"
                    hint="Choose a password with at least 15 characters. This will also verify your email."
                    fields={[
                        {
                            name: "password",
                            label: "Password",
                            type: "new-password",
                        },
                    ]}
                    submit={setPassword}
                />
            ) : (
                <p className="muted">
                    Open the setup link from your email to choose a password.
                </p>
            )}
        </AuthScreen>
    );
}
