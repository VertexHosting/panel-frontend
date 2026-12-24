import { Check, Pencil, Trash2 } from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import type { PanelConfig } from "./panel-config";

export type Preset = PanelConfig & {
    id: string;
    name: string;
    active: boolean;
};
export type PresetAction =
    | { action: "edit" | "activate" | "delete"; preset: Preset }
    | { action: "create" };

export function PresetCard({
    preset,
    appearanceName,
    canChangeTheme,
    onAction,
}: {
    preset: Preset;
    appearanceName: string;
    canChangeTheme: boolean;
    onAction: (action: PresetAction) => void;
}) {
    const { access } = useAuth();
    const canActivate = hasPermission(access, Permission.PanelConfigActivate);
    const canEdit =
        hasPermission(access, Permission.PanelConfigUpdate) &&
        (!preset.active || canActivate);
    const canDelete =
        !preset.active && hasPermission(access, Permission.PanelConfigDelete);
    return (
        <section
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
                    {!preset.active && canActivate && canChangeTheme && (
                        <Button
                            className="secondary"
                            onClick={() =>
                                onAction({
                                    action: "activate",
                                    preset,
                                })
                            }
                        >
                            Activate
                        </Button>
                    )}
                    {canEdit && (
                        <Button
                            className="secondary"
                            onClick={() =>
                                onAction({
                                    action: "edit",
                                    preset,
                                })
                            }
                        >
                            <Pencil />
                            Edit
                        </Button>
                    )}
                    {canDelete && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={"Delete " + preset.name}
                            onClick={() =>
                                onAction({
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
                    <dd>{appearanceName}</dd>
                </div>
                <div>
                    <dt>Public registration</dt>
                    <dd>{preset.registration_enabled ? "Open" : "Closed"}</dd>
                </div>
            </dl>
        </section>
    );
}
