"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PanelConfigProvider } from "@/lib/panel-config";
import { MotionConfig } from "motion/react";
import { api, ApiError, type User } from "@/lib/api";
import { SessionContext, type Access } from "@/lib/auth";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export function Providers({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [access, setAccess] = useState<Access | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reduced, setReduced] = useState(false);
    const signedIn = useRef(false);
    signedIn.current = Boolean(user);
    // Tabs can receive programmatic focus during a pointer click in Safari.
    useEffect(() => {
        let pressed: Element | null = null;
        const clear = () => {
            pressed?.removeAttribute("data-pointer-focus");
            pressed = null;
        };
        const pointerDown = (event: PointerEvent) => {
            clear();
            if (!(event.target instanceof Element)) return;
            pressed = event.target.closest('a, button, summary, [role="tab"]');
            pressed?.setAttribute("data-pointer-focus", "");
        };
        const focusOut = (event: FocusEvent) => {
            if (event.target === pressed) clear();
        };
        document.addEventListener("pointerdown", pointerDown, true);
        document.addEventListener("focusout", focusOut, true);
        document.addEventListener("keydown", clear, true);
        return () => {
            clear();
            document.removeEventListener("pointerdown", pointerDown, true);
            document.removeEventListener("focusout", focusOut, true);
            document.removeEventListener("keydown", clear, true);
        };
    }, []);

    const signOut = useCallback(() => {
        setUser(null);
        setAccess(null);
    }, []);
    const refresh = useCallback(async () => {
        const [profile, grants] = await Promise.all([
            api<User>("/me"),
            api<Access>("/me/permissions"),
        ]);
        setUser(profile);
        setAccess(grants);
        setError("");
    }, []);
    useEffect(() => {
        refresh()
            .catch((error) => {
                if (!(error instanceof ApiError && error.status === 401))
                    setError(error.message);
            })
            .finally(() => setLoading(false));
        const expired = () => {
            if (signedIn.current) signOut();
        };
        const motion = () => {
            let value = false;
            try {
                value = localStorage.getItem("vertex-reduce-motion") === "true";
            } catch {
                // Let the system motion preference take precedence.
            }
            setReduced(value);
            document.documentElement.dataset.reduceMotion = String(value);
        };
        motion();
        window.addEventListener("vertex-session-expired", expired);
        window.addEventListener("vertex-motion-change", motion);
        return () => {
            window.removeEventListener("vertex-session-expired", expired);
            window.removeEventListener("vertex-motion-change", motion);
        };
    }, [refresh, signOut]);
    return (
        <SessionContext.Provider
            value={{ user, access, loading, error, refresh, setUser, signOut }}
        >
            <MotionConfig
                reducedMotion={reduced ? "always" : "user"}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
                <TooltipProvider delayDuration={350}>
                    <PanelConfigProvider>{children}</PanelConfigProvider>
                    <Toaster
                        theme="dark"
                        position="bottom-right"
                        duration={6000}
                        visibleToasts={3}
                        closeButton
                        toastOptions={{ className: "vertex-toast" }}
                    />
                </TooltipProvider>
            </MotionConfig>
        </SessionContext.Provider>
    );
}
