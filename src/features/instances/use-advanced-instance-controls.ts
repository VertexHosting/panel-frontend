"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/session";

export function useAdvancedInstanceControls() {
    const { user } = useAuth();
    const key = "vpanel-instance-advanced-" + user.id;
    const [enabled, setEnabled] = useState(false);
    useEffect(() => {
        const read = () => {
            try {
                setEnabled(localStorage.getItem(key) === "true");
            } catch {}
        };
        read();
        window.addEventListener("storage", read);
        return () => window.removeEventListener("storage", read);
    }, [key]);
    return [
        enabled,
        (checked: boolean) => {
            setEnabled(checked);
            try {
                localStorage.setItem(key, String(checked));
            } catch {}
        },
    ] as const;
}
