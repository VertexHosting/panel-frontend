"use client";

import { api } from "@/lib/api";
import { AccountForm } from "@/components/forms/account-form";
import { ErrorNotice } from "@/components/feedback";
import { AuthScreen, VerificationLinks } from "@/features/auth/auth-screen";
import { usePanelConfig } from "@/features/config/panel-config";

export default function RegisterPage() {
    return (
        <AuthScreen
            title="Create account"
            signedOutOnly
            links={<VerificationLinks />}
        >
            <RegistrationForm />
        </AuthScreen>
    );
}

function RegistrationForm() {
    const config = usePanelConfig();
    if (!config.data?.registration_enabled) {
        if (config.loading)
            return (
                <p className="muted" role="status">
                    Checking registration…
                </p>
            );
        if (config.error)
            return (
                <ErrorNotice message={config.error} retry={config.refresh} />
            );
        return (
            <p className="muted">
                Registration is closed. If you have an invitation, open the link
                in your email.
            </p>
        );
    }

    return (
        <AccountForm
            action="Create account"
            pending="Creating account…"
            hint="Use at least 15 characters for your password. Verify your email before signing in."
            fields={[
                { name: "name", label: "Name" },
                { name: "username", label: "Username" },
                { name: "email", label: "Email", type: "email" },
                { name: "password", label: "Password", type: "new-password" },
            ]}
            submit={(values) => api<string>("/auth/register", "POST", values)}
        />
    );
}
