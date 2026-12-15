"use client";
import {
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useState,
    type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { allowed, ADMIN_ACCESS, useSession } from "./auth";
import { useData } from "./data";
import { CloudLighting } from "@/components/cloud-glass";

export const appearances = {
    desktop: { name: "Desktop", description: "Sidebar and grouped lists" },
    cloud: { name: "Cloud", description: "Floating tabs and liquid glass" },
    studio: { name: "Studio", description: "Bold type and open space" },
} as const;

export type Appearance = keyof typeof appearances;
export type PanelConfig = {
    panel_name: string;
    registration_enabled: boolean;
    appearance: Appearance;
};

type ConfigState = ReturnType<typeof useData<PanelConfig>> & {
    preview: Appearance | null;
    setPreview: (value: Appearance | null) => void;
};

const Config = createContext<ConfigState | null>(null);

export function PanelConfigProvider({ children }: { children: ReactNode }) {
    const config = useData<PanelConfig>("/panel-config");
    const { data, refresh } = config;
    const { access } = useSession();
    const path = usePathname();
    const [preview, setPreview] = useState<Appearance | null>(null);
    const canPreview =
        access && allowed(access, ADMIN_ACCESS) && allowed(access, 152);
    const active = canPreview ? preview : null;

    useEffect(() => {
        if (!canPreview) setPreview(null);
    }, [canPreview]);

    useLayoutEffect(() => {
        if (!data && !active) return;
        const saved = data?.appearance ?? "desktop";
        document.documentElement.dataset.appearance = active ?? saved;
        // Only cache the public setting. Previewing never changes another tab.
        if (data) {
            try {
                localStorage.setItem("vpanel-appearance", saved);
            } catch {
                // Storage can be unavailable in private browsing.
            }
        }
    }, [data, active]);

    useEffect(() => {
        if (data) document.title = data.panel_name;
    }, [data, path]);

    useEffect(() => {
        window.addEventListener("focus", refresh);
        return () => window.removeEventListener("focus", refresh);
    }, [refresh]);

    return (
        <Config.Provider value={{ ...config, preview: active, setPreview }}>
            {(active ?? data?.appearance) === "cloud" && <CloudLighting />}
            {children}
        </Config.Provider>
    );
}

export function usePanelConfig() {
    const value = useContext(Config);
    if (!value) throw new Error("Missing panel configuration provider");
    return value;
}
