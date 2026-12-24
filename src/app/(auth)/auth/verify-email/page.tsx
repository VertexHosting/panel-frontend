"use client";

import { AuthScreen } from "@/features/auth/auth-screen";
import { EmailVerification } from "@/features/auth/email-verification";

export default function VerifyEmailPage() {
    return (
        <AuthScreen title="Verify email">
            <EmailVerification path="/auth/verify-email" />
        </AuthScreen>
    );
}
