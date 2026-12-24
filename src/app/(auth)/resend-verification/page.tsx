"use client";

import { api } from "@/lib/api";
import { AccountForm } from "@/components/forms/account-form";
import { AuthScreen } from "@/features/auth/auth-screen";

export default function ResendVerificationPage() {
    return (
        <AuthScreen title="Resend verification">
            <AccountForm
                action="Resend verification"
                fields={[{ name: "email", label: "Email", type: "email" }]}
                submit={(values) =>
                    api<string>("/auth/resend-verification", "POST", values)
                }
            />
        </AuthScreen>
    );
}
