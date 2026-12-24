"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { SessionProvider } from "@/features/auth/session";
import { PanelConfigProvider } from "@/features/config/panel-config";

export function Providers({ children }: { children: ReactNode }) {
    usePointerFocus();
    const reduced = useReducedMotionPreference();

    return (
        <SessionProvider>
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
        </SessionProvider>
    );
}

function usePointerFocus() {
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
}

function useReducedMotionPreference() {
    const [reduced, setReduced] = useState(false);

    useEffect(() => {
        function syncPreference() {
            let value = false;
            try {
                value = localStorage.getItem("vertex-reduce-motion") === "true";
            } catch {
                // Let the system motion preference take precedence.
            }
            setReduced(value);
            document.documentElement.dataset.reduceMotion = String(value);
        }
        syncPreference();
        window.addEventListener("vertex-motion-change", syncPreference);
        return () =>
            window.removeEventListener("vertex-motion-change", syncPreference);
    }, []);
    return reduced;
}
