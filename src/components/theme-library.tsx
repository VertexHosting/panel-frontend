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
import { api } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import {
    appearances,
    usePanelConfig,
    type PanelConfig,
} from "@/lib/panel-config";
import { themeFile, type Theme } from "@/lib/themes";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { NativeSelect } from "./ui/native-select";
import { Confirm } from "./common";
import { Form } from "./instances/forms";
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
    const { access } = useAuth();
    const { preview, setPreview, data, safeTheme } = usePanelConfig();
    const [upload, setUpload] = useState(false);
    const [remove, setRemove] = useState<Theme | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const invalid =
        file &&
        (!file.name.toLowerCase().endsWith(".vpt") ||
            !file.size ||
            file.size > 10_000_000);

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
                {allowed(access, 169) && (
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
                                        <Check size={14} /> Active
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
                        </div>
                        <div className="admin-tools">
                            {!safeTheme && !current && (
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
                            {allowed(access, 169) && allowed(access, 170) && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="icon-button"
                                    asChild
                                >
                                    <Link
                                        href={
                                            "/admin/config/editor/" + theme.id
                                        }
                                        title="Edit theme"
                                        aria-label={"Edit " + theme.name}
                                    >
                                        <Pencil />
                                    </Link>
                                </Button>
                            )}
                            {allowed(access, 170) && (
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
                            {allowed(access, 172) && !usedBy.length && (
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
                {upload && (
                    <Form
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
                    </Form>
                )}
                {remove && (
                    <Confirm
                        key="delete"
                        title={"Delete “" + remove.name + "”?"}
                        description={
                            "Version " +
                            remove.version +
                            " and all of its assets will be permanently removed."
                        }
                        action="Delete theme"
                        onClose={() => setRemove(null)}
                        onConfirm={async () => {
                            await api("/themes/" + remove.id, "DELETE");
                            if (preview?.theme?.id === remove.id)
                                setPreview(null);
                            await refresh();
                            toast.success("Theme deleted");
                        }}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
