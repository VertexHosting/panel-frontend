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
import { ThemeStyles } from "@/components/theme-styles";
import type { DraftPreview, Theme } from "./themes";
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
    theme_id: string | null;
};

type Preview = { appearance: Appearance; theme?: Theme; draft?: DraftPreview };

type ConfigState = ReturnType<typeof useData<PanelConfig>> & {
    preview: Preview | null;
    safeTheme: boolean;
    setPreview: (value: Preview | null) => void;
};

const Config = createContext<ConfigState | null>(null);

export function PanelConfigProvider({ children }: { children: ReactNode }) {
    const config = useData<PanelConfig>("/panel-config");
    const { data, refresh } = config;
    const { access } = useSession();
    const path = usePathname();
    const [preview, setPreview] = useState<Preview | null>(null);
    const [safeTheme, setSafeTheme] = useState(false);
    useLayoutEffect(() => {
        setSafeTheme(document.documentElement.dataset.safeTheme === "true");
    }, []);
    const canPreview =
        access && allowed(access, ADMIN_ACCESS) && allowed(access, 152);
    const active =
        canPreview &&
        (!(preview?.theme || preview?.draft) ||
            (!safeTheme && allowed(access, 168))) &&
        (!preview?.draft ||
            (preview.draft.path === path && allowed(access, 169)))
            ? preview
            : null;
    const appearance = active?.appearance ?? data?.appearance;
    const themeId = active
        ? (active.theme?.id ?? null)
        : data
          ? (data.theme_id ?? null)
          : undefined;

    useEffect(() => {
        if (!active) return;
        const exit = (event: KeyboardEvent) => {
            if (
                event.key === "Escape" &&
                !document.querySelector('[role="dialog"], [role="alertdialog"]')
            ) {
                setPreview(null);
            }
        };
        window.addEventListener("keydown", exit);
        return () => window.removeEventListener("keydown", exit);
    }, [active]);

    useEffect(() => {
        if (!canPreview || (preview && !active)) setPreview(null);
    }, [canPreview, preview, active]);

    useLayoutEffect(() => {
        if (!data && !active) return;
        const saved = data?.appearance ?? "desktop";
        document.documentElement.dataset.appearance = appearance ?? saved;
        // Only cache the public setting. Previewing never changes another tab.
        if (data) {
            try {
                localStorage.setItem("vpanel-appearance", saved);
                if (data.theme_id)
                    localStorage.setItem("vpanel-theme", data.theme_id);
                else localStorage.removeItem("vpanel-theme");
            } catch {
                // Storage can be unavailable in private browsing.
            }
        }
    }, [data, active, appearance]);

    useEffect(() => {
        if (data) document.title = data.panel_name;
    }, [data, path]);

    useEffect(() => {
        window.addEventListener("focus", refresh);
        return () => window.removeEventListener("focus", refresh);
    }, [refresh]);

    return (
        <Config.Provider
            value={{ ...config, preview: active, safeTheme, setPreview }}
        >
            <ThemeStyles
                id={safeTheme ? null : themeId}
                preview={!!active?.theme || !!active?.draft}
                draft={active?.draft}
                onFailure={setPreview}
            />
            {appearance === "cloud" && <CloudLighting />}
            {children}
        </Config.Provider>
    );
}

export function usePanelConfig() {
    const value = useContext(Config);
    if (!value) throw new Error("Missing panel configuration provider");
    return value;
}
