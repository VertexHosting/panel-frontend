"use client";

import {
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useState,
    type ReactNode,
} from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { CloudLighting } from "@/components/navigation/cloud-glass";
import { useSession } from "@/features/auth/session";
import { ThemeStyles } from "@/features/themes/theme-styles";
import type { DraftPreview, Theme } from "@/features/themes/themes";

export const appearances = {
    desktop: { name: "Desktop", description: "Sidebar and grouped lists" },
    cloud: { name: "Cloud", description: "Floating tabs and liquid glass" },
    studio: { name: "Studio", description: "Bold type and open space" },
} as const;

export type Appearance = keyof typeof appearances;
export type PanelConfig = {
    panel_name: string;
    registration_enabled: boolean;
    show_branding?: boolean;
    appearance: Appearance;
    theme_id: string | null;
};

type Preview = { appearance: Appearance; theme?: Theme; draft?: DraftPreview };

type ConfigState = ReturnType<typeof useApiData<PanelConfig>> & {
    appearance: Appearance;
    themeId: string | null | undefined;
    preview: Preview | null;
    safeTheme: boolean;
    showBranding: boolean;
    setPreview: (value: Preview | null) => void;
};

const Config = createContext<ConfigState | null>(null);

export function PanelConfigProvider({ children }: { children: ReactNode }) {
    const config = useApiData<PanelConfig>("/panel-config");
    const { data, refresh } = config;
    const { access, user } = useSession();
    const inPanel = useSelectedLayoutSegment() === "(panel)";
    const path = usePathname();
    const [preview, setPreview] = useState<Preview | null>(null);
    const [safeTheme, setSafeTheme] = useState(false);
    useLayoutEffect(() => {
        setSafeTheme(document.documentElement.dataset.safeTheme === "true");
    }, []);
    const canPreview =
        inPanel &&
        access &&
        hasPermission(access, Permission.AdminAccess) &&
        hasPermission(access, Permission.PanelConfigView);
    const active =
        canPreview &&
        (!(preview?.theme || preview?.draft) ||
            (!safeTheme && hasPermission(access, Permission.ThemesView))) &&
        (!preview?.draft ||
            (preview.draft.path === path &&
                hasPermission(access, Permission.ThemesImport)))
            ? preview
            : null;
    // Resolve the layout and stylesheet together. A built-in choice clears any preset CSS.
    const personal = inPanel && user?.appearance ? user : null;
    const appearance =
        active?.appearance ??
        personal?.appearance ??
        data?.appearance ??
        "desktop";
    let themeId = data?.theme_id;
    if (personal) themeId = personal.theme_id ?? null;
    if (active) themeId = active.theme?.id ?? null;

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
        if (!data && !active && !personal) return;
        const saved = data?.appearance ?? "desktop";
        document.documentElement.dataset.appearance = appearance;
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
    }, [data, active, personal, appearance]);

    useEffect(() => {
        if (data) document.title = data.panel_name;
    }, [data, path]);

    useEffect(() => {
        window.addEventListener("focus", refresh);
        return () => window.removeEventListener("focus", refresh);
    }, [refresh]);

    return (
        <Config.Provider
            value={{
                ...config,
                appearance,
                themeId,
                preview: active,
                safeTheme,
                showBranding: !!data && data.show_branding !== false,
                setPreview,
            }}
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
