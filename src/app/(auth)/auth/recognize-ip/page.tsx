"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { AuthScreen } from "@/features/auth/auth-screen";
import { useEmailToken } from "@/features/auth/use-email-token";

export default function RecognizeIpPage() {
    const token = useEmailToken();
    return (
        <AuthScreen title="Review sign-in">
            {token !== null && <LoginIpReview key={token} token={token} />}
        </AuthScreen>
    );
}

function LoginIpReview({ token }: { token: string }) {
    const [ip, setIp] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [approved, setApproved] = useState(false);

    // An email preview can open this page. Only the button may consume the link.
    useEffect(() => {
        if (!token) return;
        let active = true;
        async function reviewSignIn() {
            try {
                const address = await api<string>(
                    "/auth/recognize-ip/review",
                    "POST",
                    { token },
                );
                if (active) setIp(address);
            } catch (error) {
                if (active)
                    setError(
                        error instanceof Error
                            ? error.message
                            : "Unable to review this sign-in.",
                    );
            }
        }
        void reviewSignIn();
        return () => {
            active = false;
        };
    }, [token]);

    async function approve() {
        if (!ip || busy) return;
        setBusy(true);
        setError("");
        try {
            await api("/auth/recognize-ip", "POST", { token });
            setApproved(true);
        } catch (cause) {
            setError(
                cause instanceof Error
                    ? cause.message
                    : "Unable to approve this address.",
            );
        } finally {
            setBusy(false);
        }
    }

    if (!token)
        return (
            <p className="muted">
                Open the latest link in your email or sign in again to request a
                new one.
            </p>
        );
    if (approved)
        return (
            <p role="status" className="notice success">
                IP address approved. Sign in again on the device where you
                started.
            </p>
        );
    if (!ip && !error)
        return (
            <p role="status" className="muted">
                Checking this sign-in…
            </p>
        );
    return (
        <div className="email-verification">
            {ip && (
                <>
                    <p>
                        Someone used your password to sign in from this IP
                        address.
                    </p>
                    <strong className="break-all font-mono">{ip}</strong>
                    <p className="muted">
                        Only approve this if it was you. We’ll remember this
                        address until 30 days after your last sign-in from it.
                    </p>
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            void approve();
                        }}
                    >
                        <Button
                            className="primary"
                            type="submit"
                            disabled={busy}
                        >
                            {busy ? "Approving…" : "Approve IP address"}
                        </Button>
                    </form>
                </>
            )}
            {error && (
                <p className="notice error" role="alert">
                    {error} Sign in again for a new link.
                </p>
            )}
            <Link href="/forgot-password">Wasn’t you? Reset your password</Link>
        </div>
    );
}
