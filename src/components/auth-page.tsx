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
