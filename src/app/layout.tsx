import type { Metadata } from "next";
import NextTopLoader from "nextjs-toploader";
import "./globals.css";
import "./appearance/shared.css";
import "./appearance/desktop.css";
import "./appearance/studio.css";
import "./appearance/auth.css";
import "./appearance/picker.css";
import "./appearance/cloud.css";
import "./appearance/cloud-navigation.css";
import "./appearance/cloud-controls.css";
import { themeBase } from "@/lib/themes";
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
