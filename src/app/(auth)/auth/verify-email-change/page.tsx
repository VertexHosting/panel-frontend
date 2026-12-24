"use client";

import { AuthScreen } from "@/features/auth/auth-screen";
import { EmailVerification } from "@/features/auth/email-verification";

export default function ConfirmEmailChangePage() {
    return (
        <AuthScreen title="Confirm email change">
            <EmailVerification path="/auth/verify-email-change" />
        </AuthScreen>
    );
}
