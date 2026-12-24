"use client";

import { useRouter } from "nextjs-toploader/app";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { AccountForm } from "@/components/forms/account-form";
import { AuthScreen } from "@/features/auth/auth-screen";
import { useSession } from "@/features/auth/session";
import { usePanelConfig } from "@/features/config/panel-config";

export default function LoginPage() {
    const router = useRouter();
    const { refresh } = useSession();
    const config = usePanelConfig();

    async function signIn(credentials: Record<string, string>) {
        try {
            await api("/auth/login", "POST", credentials);
        } catch (error) {
            if (
                error instanceof ApiError &&
                (error.reason === "unrecognized_ip" ||
                    error.reason === "login_email_cooldown")
            ) {
                return { checkEmail: error.message };
            }
            throw error;
        }
        // The API set the session cookie. Load the user and permission masks together.
        await refresh();
        router.replace("/");
    }

    return (
        <AuthScreen
            title="Sign in"
            signedOutOnly
            links={
                <>
                    <Link href="/forgot-password">Forgot password?</Link>
                    {config.data?.registration_enabled && (
                        <Link href="/register">Create account</Link>
                    )}
                </>
            }
        >
            <AccountForm
                action="Sign in"
                pending="Signing in…"
                fields={[
                    { name: "email", label: "Email", type: "email" },
                    {
                        name: "password",
                        label: "Password",
                        type: "current-password",
                        placeholder: "Enter your password",
                    },
                ]}
                submit={signIn}
            />
        </AuthScreen>
    );
}
