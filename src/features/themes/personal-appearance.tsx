"use client";

import { useEffect, useState } from "react";
import { Layers, Palette } from "lucide-react";
import { toast } from "sonner";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import {
    appearances,
    usePanelConfig,
    type Appearance,
} from "@/features/config/panel-config";
import type { User } from "@/features/users/user";
import { api, apiBase } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { AppearanceChoice, LayoutChoices } from "./appearance-picker";
import type { Theme } from "./themes";
import "./personal-appearance.css";

type ThemeOption = Pick<
    Theme,
    "id" | "name" | "version" | "author" | "appearance" | "thumbnail"
>;
type Preference = { appearance: Appearance | null } | { theme_id: string };

export function PersonalAppearance() {
    const { user, setUser } = useAuth();
    const { preview, setPreview, safeTheme } = usePanelConfig();
    const themes = useApiData<ThemeOption[]>("/me/themes");
    const [saving, setSaving] = useState(false);

    const refresh = themes.refresh;
    useEffect(() => {
        window.addEventListener("focus", refresh);
        return () => window.removeEventListener("focus", refresh);
    }, [refresh]);

    async function save(preference: Preference) {
        if (saving || preview) return;
        setSaving(true);
        try {
            const profile = await api<User>(
                "/me/appearance",
                "PUT",
                preference,
            );
            setUser(profile);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Couldn’t save your appearance.",
            );
            if ("theme_id" in preference) void themes.refresh();
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="surface-panel look-panel personal-appearance">
            <div>
                <h2 id="personal-appearance">Appearance</h2>
                <p className="muted" role="status">
                    {saving ? "Saving…" : "Your choice syncs across devices."}
                </p>
            </div>
            {preview && (
                <div className="personal-appearance-note">
                    <p>Exit the panel preview to change your appearance.</p>
                    <Button
                        className="secondary"
                        onClick={() => setPreview(null)}
                    >
                        Exit preview
                    </Button>
                </div>
            )}
            {safeTheme && (
                <div className="personal-appearance-note">
                    <p>Safe mode pauses custom themes in this tab.</p>
                    <a href="/preferences?safe-theme=0">Exit safe mode</a>
                </div>
            )}
            <fieldset
                className="look-choices"
                aria-labelledby="personal-appearance"
                disabled={!!preview}
                aria-busy={saving}
            >
                <AppearanceChoice
                    name="personal-appearance"
                    value="default"
                    label="Panel default"
                    description="Follow panel changes"
                    checked={!user.appearance && !user.theme_id}
                    onChange={() => save({ appearance: null })}
                >
                    <Layers size={30} strokeWidth={1.6} />
                </AppearanceChoice>
                <LayoutChoices
                    name="personal-appearance"
                    value={user.theme_id ? null : (user.appearance ?? null)}
                    onChange={(appearance) => save({ appearance })}
                />
                {themes.data?.map((theme) => (
                    <AppearanceChoice
                        key={theme.id}
                        name="personal-appearance"
                        value={theme.id}
                        label={theme.name}
                        description={
                            appearances[theme.appearance].name +
                            " · " +
                            theme.version +
                            " by " +
                            theme.author
                        }
                        checked={user.theme_id === theme.id}
                        disabled={safeTheme}
                        onChange={() => save({ theme_id: theme.id })}
                    >
                        <ThemeThumbnail theme={theme} />
                    </AppearanceChoice>
                ))}
            </fieldset>
            {themes.loading && (
                <p className="muted" role="status">
                    Loading themes…
                </p>
            )}
            {themes.error && (
                <ErrorNotice message={themes.error} retry={themes.refresh} />
            )}
        </section>
    );
}

function ThemeThumbnail({ theme }: { theme: ThemeOption }) {
    const [failed, setFailed] = useState(false);
    if (!theme.thumbnail || failed)
        return <Palette size={30} strokeWidth={1.6} />;
    return (
        <img
            src={apiBase + "/me/themes/" + theme.id + "/thumbnail"}
            alt=""
            loading="lazy"
            crossOrigin="use-credentials"
            onError={() => setFailed(true)}
        />
    );
}
