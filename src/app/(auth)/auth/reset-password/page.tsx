"use client";

import { api } from "@/lib/api";
import { AccountForm } from "@/components/forms/account-form";
import { AuthScreen } from "@/features/auth/auth-screen";
import { useEmailToken } from "@/features/auth/use-email-token";

export default function ResetPasswordPage() {
    const token = useEmailToken();
    return (
        <AuthScreen title="Set a new password">
            {token !== null && (
                <AccountForm
                    action="Set a new password"
                    fields={[
                        ...(!token
                            ? [{ name: "token", label: "Reset code" }]
                            : []),
                        {
                            name: "password",
                            label: "New password",
                            type: "new-password",
                        },
                    ]}
                    submit={(values) =>
                        api<string>("/auth/reset-password", "POST", {
                            ...values,
                            token: token || values.token,
                        })
                    }
                />
            )}
        </AuthScreen>
    );
}
