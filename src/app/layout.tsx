import type { Metadata } from "next";
import "./globals.css";
import "./appearance/shared.css";
import "./appearance/desktop.css";
import "./appearance/studio.css";
import "./appearance/auth.css";
import "./appearance/picker.css";
import "./appearance/cloud.css";
import "./appearance/cloud-navigation.css";
import "./appearance/cloud-controls.css";
import { Providers } from "./providers";
// Read the last published appearance before the first paint.
const initialAppearance = `try {
    const root = document.documentElement.dataset;
    const saved = localStorage.getItem("vpanel-appearance");
    if (["desktop", "cloud", "studio"].includes(saved)) root.appearance = saved;
    root.reduceMotion = String(localStorage.getItem("vertex-reduce-motion") === "true");
} catch {}`;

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
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
