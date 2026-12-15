"use client";
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Check, Pencil, Plus, Settings2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAuth, allowed } from "@/lib/auth";
import { useData } from "@/lib/data";
import {
    AppearancePreview,
    PresetAppearance,
} from "@/components/appearance-picker";
import {
    appearances,
    usePanelConfig,
    type PanelConfig,
} from "@/lib/panel-config";
import {
    Confirm,
    ErrorNotice,
    PageHeader,
    Skeleton,
} from "@/components/common";
import { Form, Toggle } from "@/components/instances/forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import "@/components/instances/instances.css";
import "@/components/admin/admin.css";

type Preset = PanelConfig & { id: string; name: string; active: boolean };
type Editor =
    | { action: "edit" | "activate" | "delete"; preset: Preset }
    | { action: "create" };
const path = "/panel-config/presets";

export default function PanelSettings() {
    const { access } = useAuth();
    const can = (bit: number) => allowed(access, bit);
    const config = usePanelConfig();
    const presets = useData<Preset[]>(path);
    const [editor, setEditor] = useState<Editor | null>(null);
    const active = presets.data?.find((preset) => preset.active);
    const editing = editor?.action === "edit" ? editor.preset : null;
    const initial = editing ?? active;

    async function refresh(message: string) {
        toast.success(message);
        await Promise.all([presets.refresh(), config.refresh()]);
    }

    return (
        <>
            <PageHeader
                title="Panel config"
                actions={
                    can(153) && (
                        <Button onClick={() => setEditor({ action: "create" })}>
                            <Plus />
                            New preset
                        </Button>
                    )
                }
            />
            {presets.loading && <Skeleton />}
            {presets.error && (
                <ErrorNotice message={presets.error} retry={presets.refresh} />
            )}
            {active && (
                <AppearancePreview
                    edit={
                        can(154) && can(155)
                            ? () =>
                                  setEditor({
                                      action: "edit",
                                      preset: {
                                          ...active,
                                          appearance:
                                              config.preview ??
                                              active.appearance,
                                      },
                                  })
                            : undefined
                    }
                />
            )}
            <div className="admin-stack">
                <h2>Presets</h2>
                {presets.data?.map((preset) => (
                    <section
                        key={preset.id}
                        className="surface-panel admin-block admin-preset"
                        data-active={preset.active}
                    >
                        <div className="admin-line">
                            <div className="admin-tools">
                                <h2>{preset.name}</h2>
                                {preset.active && (
                                    <span className="admin-status">
                                        <Check size={14} />
                                        Active
                                    </span>
                                )}
                            </div>
                            <div className="admin-tools">
                                {!preset.active && can(155) && (
                                    <Button
                                        className="secondary"
                                        onClick={() =>
                                            setEditor({
                                                action: "activate",
                                                preset,
                                            })
                                        }
                                    >
                                        Activate
                                    </Button>
                                )}
                                {can(154) && (!preset.active || can(155)) && (
                                    <Button
                                        className="secondary"
                                        onClick={() =>
                                            setEditor({
                                                action: "edit",
                                                preset,
                                            })
                                        }
                                    >
                                        <Pencil />
                                        Edit
                                    </Button>
                                )}
                                {!preset.active && can(156) && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        aria-label={"Delete " + preset.name}
                                        onClick={() =>
                                            setEditor({
                                                action: "delete",
                                                preset,
                                            })
                                        }
                                    >
                                        <Trash2 />
                                    </Button>
                                )}
                            </div>
                        </div>
                        <dl className="admin-facts">
                            <div>
                                <dt>Panel name</dt>
                                <dd>{preset.panel_name}</dd>
                            </div>
                            <div>
                                <dt>Appearance</dt>
                                <dd>
                                    {
                                        appearances[
                                            preset.appearance ?? "desktop"
                                        ].name
                                    }
                                </dd>
                            </div>
                            <div>
                                <dt>Public registration</dt>
                                <dd>
                                    {preset.registration_enabled
                                        ? "Open"
                                        : "Closed"}
                                </dd>
                            </div>
                        </dl>
                    </section>
                ))}
            </div>
            <AnimatePresence>
                {(editor?.action === "create" || editor?.action === "edit") && (
                    <Form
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
                        submit={async (form) => {
                            await api(
                                editing ? path + "/" + editing.id : path,
                                editing ? "PUT" : "POST",
                                {
                                    name: form.get("name"),
                                    appearance: form.get("appearance"),
                                    panel_name: form.get("panel_name"),
                                    registration_enabled: form.has(
                                        "registration_enabled",
                                    ),
                                },
                            );
                            await refresh(
                                editing?.active
                                    ? "Panel settings applied"
                                    : "Preset saved",
                            );
                            if (editing?.active) config.setPreview(null);
                        }}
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
                        <PresetAppearance
                            initial={
                                editing?.appearance ??
                                config.preview ??
                                active?.appearance ??
                                "desktop"
                            }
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
                    </Form>
                )}
                {editor?.action === "activate" && (
                    <Form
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
                            <strong>{editor.preset.panel_name}</strong> and use
                            the{" "}
                            {
                                appearances[
                                    editor.preset.appearance ?? "desktop"
                                ].name
                            }{" "}
                            appearance. Public registration will be{" "}
                            {editor.preset.registration_enabled
                                ? "open"
                                : "closed"}
                            .
                        </p>
                    </Form>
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
