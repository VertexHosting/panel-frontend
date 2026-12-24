import type { Metadata } from "next";
import NextTopLoader from "nextjs-toploader";

// Styles load in order. Keep appearances last so they can override the shared rules.
import "./globals.css";
import "@/app/styles/header-and-navigation.css";
import "@/app/styles/overview.css";
import "@/app/styles/resource-lists.css";
import "@/app/styles/forms.css";
import "@/app/styles/auth.css";
import "@/app/styles/dialogs.css";
import "@/app/styles/animations.css";
import "@/app/styles/responsive.css";
import "@/app/styles/ui-controls.css";
import "@/app/styles/section-switcher.css";
import "@/app/styles/vnode-connections.css";
import "@/app/styles/roles-and-members.css";
import "@/app/styles/account-settings.css";
import "@/app/styles/permissions.css";
import "@/app/styles/responsive-overrides.css";
import "@/app/appearance/shared.css";
import "@/app/appearance/desktop.css";
import "@/app/appearance/studio.css";
import "@/app/appearance/auth.css";
import "@/app/appearance/picker.css";
import "@/app/appearance/cloud.css";
import "@/app/appearance/cloud-navigation.css";
import "@/app/appearance/cloud-controls.css";
import { themeBase } from "@/features/themes/themes";
import { Providers } from "./providers";
// Read the last published appearance before the first paint.
const initialAppearance = `(() => {
    const mode = new URLSearchParams(location.search).get("safe-theme");
    let safe = mode === "1";
    try {
        if (mode === "0") sessionStorage.removeItem("vpanel-safe-theme");
        if (safe) sessionStorage.setItem("vpanel-safe-theme", "1");
        safe = sessionStorage.getItem("vpanel-safe-theme") === "1";
    } catch {}
    document.documentElement.dataset.safeTheme = String(safe);
    try {
        const root = document.documentElement.dataset;
        const saved = localStorage.getItem("vpanel-appearance");
        if (["desktop", "cloud", "studio"].includes(saved)) root.appearance = saved;
        root.reduceMotion = String(localStorage.getItem("vertex-reduce-motion") === "true");
        const theme = localStorage.getItem("vpanel-theme");
        if (!safe && /^[1-9][0-9]{0,18}$/.test(theme || "")) {
            const link = document.createElement("link");
            link.id = "vpanel-theme";
            link.rel = "stylesheet";
            link.href = ${JSON.stringify(themeBase)} + theme + "/theme.css";
            link.onerror = () => link.remove();
            document.head.append(link);
        }
    } catch {}
})();`;

export const metadata: Metadata = {
    title: "vPanel",
    description: "Manage your account and vNodes",
};
export default function RootLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    return (
        <html
            className="dark"
            lang="en"
            data-appearance="desktop"
            suppressHydrationWarning
            style={{
                background: "var(--canvas, #161619)",
                colorScheme: "dark",
            }}
        >
            <head>
                <script
                    dangerouslySetInnerHTML={{ __html: initialAppearance }}
                />
            </head>
            <body>
                <NextTopLoader
                    color="var(--accent, #94a5ff)"
                    height={2}
                    showSpinner={false}
                    shadow={false}
                    showForHashAnchor={false}
                />
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
