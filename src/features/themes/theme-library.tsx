"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "motion/react";
import {
    Check,
    Download,
    Eye,
    Palette,
    Pencil,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Confirm } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import { useAuth } from "@/features/auth/session";
import {
    appearances,
    usePanelConfig,
    type PanelConfig,
} from "@/features/config/panel-config";
import { themeFile, type Theme } from "./themes";
import { PresetAppearance } from "./appearance-picker";
import "./theme-library.css";

export function ThemePicker({
    initial,
    themes,
    editable,
}: {
    initial?: PanelConfig;
    themes: Theme[];
    editable: boolean;
}) {
    const [selected, setSelected] = useState(initial?.theme_id ?? "");
    const theme = themes.find((item) => item.id === selected);
    return (
        <>
            {editable && (themes.length > 0 || selected) && (
                <Label>
                    Theme
                    <NativeSelect
                        name="theme_id"
                        value={selected}
                        onChange={(event) => setSelected(event.target.value)}
                    >
                        <option value="">Built-in appearance</option>
                        {selected && !theme && (
                            <option value={selected}>Current theme</option>
                        )}
                        {themes.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name} · {item.version} by {item.author}
                            </option>
                        ))}
                    </NativeSelect>
                </Label>
            )}
            {selected ? (
                <p className="muted">
                    {theme?.name ?? "This custom theme"} uses the{" "}
                    {
                        appearances[
                            theme?.appearance ??
                                initial?.appearance ??
                                "desktop"
                        ].name
                    }{" "}
                    layout.
                </p>
            ) : (
                <PresetAppearance initial={initial?.appearance ?? "desktop"} />
            )}
        </>
    );
}

type Preset = PanelConfig & { name: string };
type Props = {
    themes: Theme[];
    presets: Preset[];
    refresh: () => Promise<void>;
    apply?: (theme: Theme) => void;
};

export function ThemeLibrary({ themes, presets, refresh, apply }: Props) {
    const { access, user, refresh: refreshAccount } = useAuth();
    const { preview, setPreview, data, safeTheme, themeId } = usePanelConfig();
    const canPublish =
        hasPermission(access, Permission.ThemesApply) &&
        hasPermission(access, Permission.PanelConfigActivate);
    const [upload, setUpload] = useState(false);
    const [availability, setAvailability] = useState<Theme | null>(null);
    const [remove, setRemove] = useState<Theme | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const invalid =
        file &&
        (!file.name.toLowerCase().endsWith(".vpt") ||
            !file.size ||
            file.size > 10_000_000);

    async function refreshAfterRemoval(id: string) {
        await refresh();
        if (user.theme_id === id) await refreshAccount();
    }

    async function changeAvailability(theme: Theme) {
        const selectable = !theme.user_selectable;
        try {
            await api("/themes/" + theme.id + "/availability", "PUT", {
                user_selectable: selectable,
                revision: theme.revision,
            });
        } catch (error) {
            if (error instanceof ApiError && error.status === 409) {
                if (preview?.theme?.id === theme.id) setPreview(null);
                await refresh();
                toast.error("Theme changed. Review it before trying again.");
                return;
            }
            throw error;
        }
        if (selectable) await refresh();
        else await refreshAfterRemoval(theme.id);
        toast.success(
            selectable
                ? "Theme available in Preferences"
                : "Theme hidden from Preferences",
        );
    }

    return (
        <section
            className="surface-panel admin-block theme-library"
            id="themes"
            data-vp="theme-library"
        >
            <div className="admin-line">
                <div>
                    <h2>Themes</h2>
                    <p className="muted">
                        Create or import a .vpt package and preview it in this
                        tab.
                    </p>
                </div>
                {hasPermission(access, Permission.ThemesImport) && (
                    <div className="admin-tools">
                        <Button asChild className="secondary">
                            <Link href="/admin/config/editor">
                                <Pencil /> Open theme editor
                            </Link>
                        </Button>
                        <Button
                            className="secondary"
                            onClick={() => {
                                setFile(null);
                                setUpload(true);
                            }}
                        >
                            <Upload /> Import theme
                        </Button>
                    </div>
                )}
            </div>
            {themes.map((theme) => {
                const current = data?.theme_id === theme.id;
                const checking = preview?.theme?.id === theme.id;
                const canPreview =
                    !safeTheme && (checking || themeId !== theme.id);
                const usedBy = presets.filter(
                    (preset) => preset.theme_id === theme.id,
                );
                return (
                    <div className="theme-row" key={theme.id}>
                        <div className="theme-thumb">
                            {theme.thumbnail ? (
                                <img
                                    src={themeFile(theme.id, "thumbnail")}
                                    loading="lazy"
                                    alt=""
                                    crossOrigin="use-credentials"
                                />
                            ) : (
                                <Palette size={22} />
                            )}
                        </div>
                        <div className="theme-info">
                            <div className="admin-tools">
                                <strong>{theme.name}</strong>
                                {current && (
                                    <span className="admin-status">
                                        <Check size={14} /> Panel default
                                    </span>
                                )}
                            </div>
                            <small>
                                {theme.version} · {theme.author} ·{" "}
                                {appearances[theme.appearance].name}
                            </small>
                            {!!usedBy.length && (
                                <small>
                                    Used by{" "}
                                    {usedBy.map((item) => item.name).join(", ")}
                                </small>
                            )}
                            {typeof theme.user_selectable === "boolean" &&
                                (canPublish ? (
                                    <label className="theme-availability">
                                        <Switch
                                            size="sm"
                                            checked={theme.user_selectable}
                                            aria-label={
                                                "Show in Preferences · " +
                                                theme.name
                                            }
                                            onCheckedChange={() =>
                                                setAvailability(theme)
                                            }
                                        />
                                        Show in Preferences
                                    </label>
                                ) : (
                                    <small>
                                        {theme.user_selectable
                                            ? "Available in Preferences"
                                            : "Hidden from Preferences"}
                                    </small>
                                ))}
                        </div>
                        <div className="admin-tools">
                            {canPreview && (
                                <Button
                                    className="secondary"
                                    onClick={() =>
                                        setPreview(
                                            checking
                                                ? null
                                                : {
                                                      appearance:
                                                          theme.appearance,
                                                      theme,
                                                  },
                                        )
                                    }
                                >
                                    {checking ? (
                                        <>
                                            <X /> Exit preview
                                        </>
                                    ) : (
                                        <>
                                            <Eye /> Preview
                                        </>
                                    )}
                                </Button>
                            )}
                            {apply && !current && !safeTheme && (
                                <Button
                                    className="secondary"
                                    onClick={() => apply(theme)}
                                >
                                    Use theme
                                </Button>
                            )}
                            {hasPermission(access, Permission.ThemesImport) &&
                                hasPermission(
                                    access,
                                    Permission.ThemesExport,
                                ) && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="icon-button"
                                        asChild
                                    >
                                        <Link
                                            href={
                                                "/admin/config/editor/" +
                                                theme.id
                                            }
                                            title="Edit theme"
                                            aria-label={"Edit " + theme.name}
                                        >
                                            <Pencil />
                                        </Link>
                                    </Button>
                                )}
                            {hasPermission(access, Permission.ThemesExport) && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="icon-button"
                                    asChild
                                >
                                    <a
                                        href={themeFile(theme.id, "download")}
                                        title="Export .vpt"
                                        aria-label={"Export " + theme.name}
                                        download
                                    >
                                        <Download />
                                    </a>
                                </Button>
                            )}
                            {hasPermission(access, Permission.ThemesDelete) &&
                                !usedBy.length && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="icon-button destructive"
                                        aria-label={"Delete " + theme.name}
                                        title="Delete theme"
                                        onClick={() => setRemove(theme)}
                                    >
                                        <Trash2 />
                                    </Button>
                                )}
                        </div>
                    </div>
                );
            })}
            <div className="theme-help">
                <div className="admin-tools">
                    <span className="muted">Examples</span>
                    <a href="/themes/aurora.vpt" download>
                        <Download size={14} /> Aurora
                    </a>
                    <a href="/themes/ichigo.vpt" download>
                        <Download size={14} /> Ichigo
                    </a>
                </div>
                {!safeTheme && (
                    <a href="/admin/config?safe-theme=1">
                        Open without custom CSS
                    </a>
                )}
            </div>
            <AnimatePresence>
                {availability && (
                    <Confirm
                        key="availability"
                        tone={
                            availability.user_selectable ? "danger" : "primary"
                        }
                        title={
                            availability.user_selectable
                                ? `Hide “${availability.name}” from Preferences?`
                                : `Show “${availability.name}” in Preferences?`
                        }
                        description={
                            availability.user_selectable
                                ? "Anyone who chose this theme will return to the panel default. Panel presets stay unchanged."
                                : "All users can choose this theme. Its CSS and assets will be publicly accessible. Only share themes you trust."
                        }
                        action={
                            availability.user_selectable
                                ? "Hide theme"
                                : "Show theme"
                        }
                        onClose={() => setAvailability(null)}
                        onConfirm={() => changeAvailability(availability)}
                    />
                )}
                {upload && (
                    <FormDialog
                        key="upload"
                        title="Import theme"
                        icon={Palette}
                        action="Import"
                        description="Only import CSS from authors you trust. A theme can hide or change the appearance of controls, including on the login page."
                        disabled={!file || !!invalid}
                        onClose={() => setUpload(false)}
                        submit={async () => {
                            if (!file || invalid) return;
                            const form = new FormData();
                            form.set("theme", file);
                            await api("/themes", "POST", form);
                            await refresh();
                            toast.success("Theme imported");
                        }}
                    >
                        <Label className="blueprint-picker theme-upload">
                            <Upload />
                            {file?.name ?? "Choose a .vpt file or drop it here"}
                            <input
                                type="file"
                                accept=".vpt"
                                aria-label="Theme package"
                                required
                                onChange={(event) =>
                                    setFile(event.target.files?.[0] ?? null)
                                }
                            />
                        </Label>
                        <p
                            role="status"
                            className={invalid ? "notice error" : "muted"}
                        >
                            {invalid
                                ? "Choose a nonempty .vpt file up to 10 MB."
                                : "Up to 10 MB. Include manifest.json and theme.css at the root of the ZIP archive."}
                        </p>
                    </FormDialog>
                )}
                {remove && (
                    <Confirm
                        key="delete"
                        title={"Delete “" + remove.name + "”?"}
                        description={
                            "Version " +
                            remove.version +
                            " and all of its assets will be permanently removed." +
                            (remove.user_selectable
                                ? " Anyone who chose this theme will return to the panel default."
                                : "")
                        }
                        action="Delete theme"
                        onClose={() => setRemove(null)}
                        onConfirm={async () => {
                            await api("/themes/" + remove.id, "DELETE");
                            if (preview?.theme?.id === remove.id)
                                setPreview(null);
                            await refreshAfterRemoval(remove.id);
                            toast.success("Theme deleted");
                        }}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
