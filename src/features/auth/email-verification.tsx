"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useSession } from "./session";
import { useEmailToken } from "./use-email-token";

export function EmailVerification({
    path,
}: {
    path: "/auth/verify-email" | "/auth/verify-email-change";
}) {
    const token = useEmailToken();
    const { signOut } = useSession();
    const started = useRef(false);
    const [verification, setVerification] = useState<{
        status: "pending" | "success" | "error";
        message: string;
    }>({ status: "pending", message: "Verifying your email…" });
    useEffect(() => {
        if (token === null || started.current) return;
        started.current = true;

        async function verify() {
            if (!token) {
                setVerification({
                    status: "error",
                    message:
                        "This link is missing a verification token. Open the full link from your email or request a new one.",
                });
                return;
            }
            try {
                await api(path, "POST", { token });
                if (path === "/auth/verify-email-change") signOut();
                setVerification({
                    status: "success",
                    message: "Your email is verified. You can now sign in.",
                });
            } catch (error) {
                setVerification({
                    status: "error",
                    message:
                        error instanceof Error
                            ? error.message
                            : "Unable to verify your email. Please request a new link.",
                });
            }
        }
        void verify();
    }, [token, path, signOut]);

    return (
        <div className="email-verification" role="status" aria-live="polite">
            {verification.status === "pending" && (
                <LoaderCircle size={22} className="spin" />
            )}
            <p
                className={
                    verification.status === "error" ? "notice error" : "muted"
                }
            >
                {verification.message}
            </p>
            {verification.status === "error" &&
                path === "/auth/verify-email" && (
                    <Link href="/resend-verification">
                        Send a new verification email
                    </Link>
                )}
        </div>
    );
}
