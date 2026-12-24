"use client";

import { api } from "@/lib/api";
import { AccountForm } from "@/components/forms/account-form";
import { AuthScreen } from "@/features/auth/auth-screen";

export default function ForgotPasswordPage() {
    return (
        <AuthScreen title="Reset your password">
            <AccountForm
                action="Reset your password"
                fields={[{ name: "email", label: "Email", type: "email" }]}
                confirm={({ email }) => ({
                    title: "Send password reset email?",
                    description: `If ${email.trim()} belongs to a verified account, we’ll send a reset link that expires in 30 minutes.`,
                    action: "Send reset link",
                    tone: "primary",
                })}
                submit={(values) =>
                    api<string>("/auth/forgot-password", "POST", values)
                }
            />
        </AuthScreen>
    );
}
