"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import { FormDialog } from "@/components/forms/form-dialog";
import { Toggle } from "@/components/forms/form-fields";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/features/auth/session";
import {
    PresetCard,
    type Preset,
    type PresetAction,
} from "@/features/config/preset-card";
import { PanelSettings } from "@/features/config/panel-settings";
import { AppearancePreview } from "@/features/themes/appearance-picker";
import { ThemeLibrary, ThemePicker } from "@/features/themes/theme-library";
import type { Theme } from "@/features/themes/themes";
import {
    appearances,
    usePanelConfig,
    type PanelConfig,
} from "@/features/config/panel-config";
import "@/features/instances/instances.css";
import "@/app/styles/admin.css";

const path = "/panel-config/presets";

export default function PanelConfigPage() {
    const { access } = useAuth();
    const can = (bit: number) => hasPermission(access, bit);
    const config = usePanelConfig();
    const presets = useApiData<Preset[]>(path);
    const library = useApiData<Theme[]>(
        can(Permission.ThemesView) ? "/themes" : null,
    );
    const themes = library.data ?? [];
    const canApply = can(Permission.ThemesView) && can(Permission.ThemesApply);
    const themeName = (id: string) => {
        const theme = themes.find((item) => item.id === id);
        return theme ? theme.name + " · " + theme.version : "Custom theme";
    };
    const [editor, setEditor] = useState<PresetAction | null>(null);
    const active = presets.data?.find((preset) => preset.active);
    const editing = editor?.action === "edit" ? editor.preset : null;
    const initial =
        editing ??
        (active && {
            ...active,
            appearance: config.preview?.appearance ?? active.appearance,
            theme_id: canApply
                ? config.preview
                    ? (config.preview.theme?.id ?? null)
                    : active.theme_id
                : null,
        });

    function editAppearance(
        appearance: PanelConfig["appearance"],
        theme_id: string | null,
    ) {
        if (active)
            setEditor({
                action: "edit",
                preset: { ...active, appearance, theme_id },
            });
    }

    async function savePreset(form: FormData) {
        await api(
            editing ? path + "/" + editing.id : path,
            editing ? "PUT" : "POST",
            {
                name: form.get("name"),
                appearance: form.get("appearance"),
                theme_id: canApply ? form.get("theme_id") || null : undefined,
                panel_name: form.get("panel_name"),
                registration_enabled: form.has("registration_enabled"),
            },
        );
        await refresh(
            editing?.active ? "Panel settings applied" : "Preset saved",
        );
        if (editing?.active) config.setPreview(null);
    }

    async function refresh(message: string) {
        toast.success(message);
        await Promise.all([presets.refresh(), config.refresh()]);
    }

    return (
        <>
            <PageHeader
                title="Panel config"
                actions={
                    can(Permission.PanelConfigCreate) && (
                        <Button onClick={() => setEditor({ action: "create" })}>
                            <Plus />
                            New preset
                        </Button>
                    )
                }
            />
            <PanelSettings />
            {presets.loading && <Skeleton />}
            {presets.error && (
                <ErrorNotice message={presets.error} retry={presets.refresh} />
            )}
            {config.safeTheme && (
                <p className="notice">
                    Custom CSS is disabled in this tab.{" "}
                    <a href="/admin/config?safe-theme=0">Exit recovery mode</a>
                </p>
            )}
            {active && (
                <AppearancePreview
                    edit={
                        can(Permission.PanelConfigUpdate) &&
                        can(Permission.PanelConfigActivate) &&
                        ((!active.theme_id && !config.preview?.theme) ||
                            canApply)
                            ? () =>
                                  editAppearance(
                                      config.preview?.appearance ??
                                          active.appearance,
                                      config.preview?.theme?.id ?? null,
                                  )
                            : undefined
                    }
                />
            )}
            {can(Permission.ThemesView) && library.error && (
                <ErrorNotice message={library.error} retry={library.refresh} />
            )}
            {can(Permission.ThemesView) && library.data && (
                <ThemeLibrary
                    themes={themes}
                    presets={presets.data ?? []}
                    refresh={library.refresh}
                    apply={
                        canApply &&
                        can(Permission.PanelConfigUpdate) &&
                        can(Permission.PanelConfigActivate) &&
                        active
                            ? (theme) =>
                                  editAppearance(theme.appearance, theme.id)
                            : undefined
                    }
                />
            )}
            <div className="admin-stack">
                <h2>Presets</h2>
                {presets.data?.map((preset) => (
                    <PresetCard
                        key={preset.id}
                        preset={preset}
                        appearanceName={
                            preset.theme_id
                                ? themeName(preset.theme_id)
                                : appearances[preset.appearance ?? "desktop"]
                                      .name
                        }
                        canChangeTheme={
                            canApply || (!preset.theme_id && !active?.theme_id)
                        }
                        onAction={setEditor}
                    />
                ))}
            </div>
            <AnimatePresence>
                {(editor?.action === "create" || editor?.action === "edit") && (
                    <FormDialog
                        key="editor"
                        title={editing ? "Edit preset" : "New preset"}
                        icon={editing ? undefined : Settings2}
                        description={
                            editing
                                ? undefined
                                : "Start with the active settings. Activate the preset when you’re ready to apply it."
                        }
                        disabled={!!active && !active.appearance}
                        action={
                            editing?.active
                                ? "Save and apply"
                                : editing
                                  ? "Save changes"
                                  : "Create preset"
                        }
                        onClose={() => setEditor(null)}
                        submit={savePreset}
                    >
                        <Label>
                            Preset name
                            <Input
                                required
                                name="name"
                                placeholder="Invite only"
                                maxLength={64}
                                defaultValue={editing?.name}
                            />
                        </Label>
                        <Label>
                            Panel name
                            <Input
                                required
                                name="panel_name"
                                placeholder="vPanel"
                                maxLength={48}
                                defaultValue={initial?.panel_name ?? "vPanel"}
                            />
                        </Label>
                        {active && !active.appearance && (
                            <p className="notice error">
                                Restart the updated vPanel API to save
                                appearances.
                            </p>
                        )}
                        <ThemePicker
                            initial={initial}
                            themes={themes}
                            editable={canApply}
                        />
                        <div className="creation-option">
                            <Toggle
                                name="registration_enabled"
                                initial={initial?.registration_enabled ?? true}
                                label="Allow public registration"
                            />
                            <p className="muted">
                                Admins can still create accounts when
                                registration is closed.
                            </p>
                        </div>
                        {editing && !editing.active && (
                            <p className="muted">
                                This preset takes effect when you activate it.
                            </p>
                        )}
                    </FormDialog>
                )}
                {editor?.action === "activate" && (
                    <FormDialog
                        key="activate"
                        title={"Activate “" + editor.preset.name + "”?"}
                        action="Activate"
                        onClose={() => setEditor(null)}
                        submit={async () => {
                            await api(
                                path + "/" + editor.preset.id + "/activate",
                                "POST",
                            );
                            await refresh("Preset activated");
                            config.setPreview(null);
                        }}
                    >
                        <p>
                            The panel will be called{" "}
                            <strong>{editor.preset.panel_name}</strong> and use{" "}
                            {editor.preset.theme_id
                                ? themeName(editor.preset.theme_id)
                                : appearances[editor.preset.appearance].name}
                            . Public registration will be{" "}
                            {editor.preset.registration_enabled
                                ? "open"
                                : "closed"}
                            .
                        </p>
                    </FormDialog>
                )}
                {editor?.action === "delete" && (
                    <Confirm
                        key="delete"
                        title={"Delete “" + editor.preset.name + "”?"}
                        description="This removes the saved preset permanently. Your active settings will stay the same."
                        action="Delete preset"
                        onClose={() => setEditor(null)}
                        onConfirm={async () => {
                            await api(path + "/" + editor.preset.id, "DELETE");
                            await refresh("Preset deleted");
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
