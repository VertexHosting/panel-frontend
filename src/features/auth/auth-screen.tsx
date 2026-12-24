"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "nextjs-toploader/app";
import { usePanelConfig } from "@/features/config/panel-config";
import { AuthCredit } from "@/features/config/branding";
import vertexIcon from "@/assets/vertex-icon.png";
import { useSession } from "./session";

export function AuthScreen({
    title,
    children,
    links,
    signedOutOnly,
}: {
    title: string;
    children: ReactNode;
    links?: ReactNode;
    signedOutOnly?: boolean;
}) {
    const config = usePanelConfig();
    const { user, access, loading } = useSession();
    const { replace } = useRouter();
    useEffect(() => {
        if (signedOutOnly && !loading && user && access) replace("/");
    }, [signedOutOnly, loading, user, access, replace]);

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
                    <h1 id="auth-heading">{title}</h1>
                    {children}
                    <nav className="auth-links" aria-label="Account help">
                        {links ?? <Link href="/login">Back to sign in</Link>}
                    </nav>
                </section>
            </div>
            <AuthCredit />
        </main>
    );
}

export function VerificationLinks() {
    return (
        <>
            <Link href="/login">Back to sign in</Link>
            <Link href="/resend-verification">Resend verification</Link>
        </>
    );
}
