"use client";
import { useLayoutEffect } from "react";
import { toast } from "sonner";
import { previewStyles, themeFile, type DraftPreview } from "@/lib/themes";

export function ThemeStyles({
    id,
    preview,
    draft,
    onFailure,
}: {
    id: string | null | undefined;
    preview: boolean;
    draft?: DraftPreview;
    onFailure: (value: null) => void;
}) {
    useLayoutEffect(() => {
        if (id === undefined) return;
        const previous = document.getElementById("vpanel-theme");
        const source = draft ?? id;
        if (!source || document.documentElement.dataset.safeTheme === "true") {
            previous?.remove();
            return;
        }

        if (!preview && typeof source === "string") {
            const href = themeFile(source, "theme.css");
            if (previous?.getAttribute("href") === href) return;
            previous?.remove();
            const link = document.createElement("link");
            link.id = "vpanel-theme";
            link.rel = "stylesheet";
            link.href = href;
            link.onerror = () => {
                link.remove();
                toast.error(
                    "Theme unavailable. Using the built-in appearance.",
                );
            };
            document.head.append(link);
            return () => link.remove();
        }

        previous?.remove();
        const controller = new AbortController();
        const style = document.createElement("style");
        style.id = "vpanel-theme";
        previewStyles(source, controller.signal)
            .then((css) => {
                if (controller.signal.aborted) return;
                style.textContent = css;
                document.head.append(style);
            })
            .catch((error: Error) => {
                if (controller.signal.aborted) return;
                controller.abort();
                onFailure(null);
                toast.error("Couldn’t load the preview", {
                    description: error.message,
                });
            });
        return () => {
            controller.abort();
            style.remove();
        };
    }, [id, preview, draft, onFailure]);
    return null;
}
