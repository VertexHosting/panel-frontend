"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { useEffect, useRef, useState } from "react";
import { usePanelConfig } from "@/lib/panel-config";
import { useSession } from "@/lib/auth";
import { AccountForm, authForms } from "./account-form";
import Image from "next/image";
import vertexIcon from "@/assets/vertex-icon.png";
import { api } from "@/lib/api";
import { LoaderCircle } from "lucide-react";
import { ErrorNotice } from "./common";
import { Button } from "./ui/button";

export function AuthPage() {
    const path = usePathname();
    const { replace } = useRouter();
    const { user, access, loading, refresh, signOut } = useSession();
    const [token, setToken] = useState("");
    const config = usePanelConfig();
    const spec = authForms[path];
    const verifyingEmail =
        path === "/auth/verify-email" || path === "/auth/verify-email-change";
    const started = useRef<string | null>(null);
    const [verification, setVerification] = useState<{
        status: "pending" | "success" | "error";
        message: string;
    }>({ status: "pending", message: "Verifying your email…" });
    useEffect(() => {
        if (started.current === path) return;
        started.current = path;
        const value =
            new URLSearchParams(location.hash.slice(1)).get("token") ??
            new URLSearchParams(location.search).get("token");
        setToken(value ?? "");
        if (value) {
            const url = new URL(location.href);
            url.searchParams.delete("token");
            url.hash = "";
            history.replaceState(null, "", url.pathname + url.search);
        }
        if (!verifyingEmail) return;
        if (!value) {
            setVerification({
                status: "error",
                message:
                    "This link is missing a verification token. Open the full link from your email or request a new one.",
            });
            return;
        }
        setVerification({
            status: "pending",
            message: "Verifying your email…",
        });
        void api<string>(path, "POST", { token: value })
            .then(() => {
                if (path === "/auth/verify-email-change") signOut();
                setVerification({
                    status: "success",
                    message: "Your email is verified. You can now sign in.",
                });
            })
            .catch((error: unknown) => {
                setVerification({
                    status: "error",
                    message:
                        error instanceof Error
                            ? error.message
                            : "Unable to verify your email. Please request a new link.",
                });
            });
    }, [path, verifyingEmail, signOut]);
    useEffect(() => {
        if (
            !loading &&
            user &&
            access &&
            (path === "/login" || path === "/register")
        )
            replace("/");
    }, [loading, user, access, path, replace]);
    if (!spec) return <ErrorNotice message="Page not found" />;
    return (
        <main data-vp="auth" className="auth-layout">
            <div data-vp="auth-window" className="auth-window">
                <div className="auth-identity">
                    <Image
                        src={vertexIcon}
                        data-vp="auth-logo"
                        className="auth-symbol"
                        width={104}
                        height={104}
                        alt=""
                        preload
                    />
                    <strong>{config.data?.panel_name ?? "vPanel"}</strong>
                </div>
                <section
                    data-vp="auth-panel"
                    className="auth-panel"
                    aria-labelledby="auth-heading"
                >
                    <h1 id="auth-heading">{spec.title}</h1>
                    {path === "/register" &&
                    !config.data?.registration_enabled ? (
                        config.loading ? (
                            <p className="muted" role="status">
                                Checking registration…
                            </p>
                        ) : config.error ? (
                            <ErrorNotice
                                message={config.error}
                                retry={config.refresh}
                            />
                        ) : (
                            <p className="muted">
                                Registration is closed. If you have an
                                invitation, open the link in your email.
                            </p>
                        )
                    ) : path === "/auth/setup" && !token ? (
                        <p className="muted">
                            Open the setup link from your email to choose a
                            password.
                        </p>
                    ) : path === "/auth/recognize-ip" ? (
                        <LoginIpReview key={token} token={token} />
                    ) : verifyingEmail ? (
                        <div
                            className="email-verification"
                            role="status"
                            aria-live="polite"
                        >
                            {verification.status === "pending" && (
                                <LoaderCircle size={22} className="spin" />
                            )}
                            <p
                                className={
                                    verification.status === "error"
                                        ? "notice error"
                                        : "muted"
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
                    ) : (
                        <AccountForm
                            key={`${path}:${token}`}
                            spec={spec}
                            initial={token ? { token } : {}}
                            onUser={async () => {
                                await refresh();
                            }}
                            onSignedOut={() => {
                                signOut();
                                replace("/login");
                            }}
                        />
                    )}
                    <nav className="auth-links" aria-label="Account help">
                        {path === "/login" ? (
                            <>
                                <Link href="/forgot-password">
                                    Forgot password?
                                </Link>
                                {config.data?.registration_enabled && (
                                    <Link href="/register">Create account</Link>
                                )}
                            </>
                        ) : (
                            <>
                                <Link href="/login">Back to sign in</Link>
                                {(path === "/register" ||
                                    path === "/auth/setup") && (
                                    <Link href="/resend-verification">
                                        Resend verification
                                    </Link>
                                )}
                            </>
                        )}
                    </nav>
                </section>
            </div>
        </main>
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
        void api<string>("/auth/recognize-ip/review", "POST", { token })
            .then((address) => {
                if (active) setIp(address);
            })
            .catch((cause) => {
                if (active)
                    setError(
                        cause instanceof Error
                            ? cause.message
                            : "Unable to review this sign-in.",
                    );
            });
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
