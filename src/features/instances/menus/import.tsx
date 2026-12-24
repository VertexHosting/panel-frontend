"use client";

import { useState } from "react";
import { FileInput } from "lucide-react";
import { toast } from "sonner";
import { Permission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ErrorNotice } from "@/components/feedback";
import { FormDialog } from "@/components/forms/form-dialog";
import type { InstancePanelProps } from "@/features/instances/instance";
import {
    BlueprintInput,
    useBlueprint,
    type Preview,
} from "@/features/instances/creation/blueprint";

type Impact = { revision: string; existing: number; has_scripts: boolean };
type Permissions = InstancePanelProps["can"];

export function useMenuImport(
    base: string,
    can: Permissions,
    preview: Preview | undefined,
    standalone = false,
) {
    // Bind opt-in and confirmation to this selection, even if the user
    // removes a file and chooses another package with the same name.
    const [selected, select] = useState<Preview>();
    const [approval, approve] = useState<{
        preview: Preview;
        revision: string;
    }>();
    const menus = preview?.menus ?? [];
    const instance = menus.some((menu) => menu.scope === "instance");
    const application = menus.some((menu) => menu.scope === "application");
    const keys = [
        ...new Set(
            menus.flatMap((menu) =>
                menu.application ? [menu.application] : [],
            ),
        ),
    ].sort();
    const query = new URLSearchParams({
        instance: String(instance),
        application: String(application),
    });
    if (keys.length) query.set("application_keys", keys.join(","));
    const scripts = menus.some((menu) => menu.has_scripts);
    const enabled = standalone || (!!preview && selected === preview);
    const permitted =
        (!instance || can(Permission.InstancesMenusManage)) &&
        (!application || can(Permission.InstancesAppMenusManage));
    const impact = useApiData<Impact>(
        enabled && menus.length && permitted
            ? base + "/menus/import?" + query
            : null,
    );
    const current = impact.data;
    const confirmed =
        !!approval &&
        approval.preview === preview &&
        approval.revision === current?.revision;
    const needsExec =
        (scripts || current?.has_scripts) && !can(Permission.InstancesExec);
    const blocked =
        enabled &&
        (!menus.length ||
            !permitted ||
            needsExec ||
            !current ||
            !!impact.error ||
            impact.loading ||
            impact.refreshing ||
            (current.existing > 0 && !confirmed));

    function attach(body: FormData) {
        if (!enabled) return;
        if (blocked || !current)
            throw new Error("Review the menu import first.");
        body.set(
            "replace_menus",
            JSON.stringify({ revision: current.revision, confirmed }),
        );
    }

    function review() {
        if (!preview) return null;
        if (!menus.length)
            return standalone ? (
                <p className="muted">This blueprint has no menus to import.</p>
            ) : (
                <small>
                    This blueprint has no menus. Existing menus will stay in
                    place.
                </small>
            );
        if (!permitted || (scripts && !can(Permission.InstancesExec)))
            return (
                <small>
                    {permitted
                        ? "Importing scripts requires the “Execute commands as guest root” permission."
                        : "You need permission to manage each menu type in this package."}
                    {!standalone && " Reinstall will keep existing menus."}
                </small>
            );
        return (
            <section className="blueprint-input">
                {!standalone && (
                    <Label className="guest-toggle">
                        Replace existing menus
                        <Switch
                            checked={enabled}
                            onCheckedChange={(checked) => {
                                select(checked ? preview : undefined);
                                approve(undefined);
                            }}
                        />
                    </Label>
                )}
                {!enabled ? (
                    <small>
                        Leave this off to keep your edits. Turn it on to import
                        this package’s menus after setup succeeds.
                    </small>
                ) : (
                    <>
                        <strong>
                            {menus.length}{" "}
                            {menus.length === 1 ? "menu" : "menus"} to import
                        </strong>
                        {menus.map((menu, i) => (
                            <small key={i}>
                                {menu.scope === "instance"
                                    ? "Instance"
                                    : (menu.application ??
                                      "Blueprint app")}{" "}
                                · {menu.name} · {menu.items}{" "}
                                {menu.items === 1 ? "item" : "items"}
                            </small>
                        ))}
                        {scripts && (
                            <small>
                                Only import trusted packages. These scripts can
                                run as root inside the instance.
                            </small>
                        )}
                        {!standalone && (
                            <small>
                                vPanel skips the import if setup fails or
                                someone edits these menus during installation.
                            </small>
                        )}
                        {impact.error ? (
                            <ErrorNotice
                                message={impact.error}
                                retry={impact.refresh}
                            />
                        ) : !current ? (
                            <small>Checking existing menus…</small>
                        ) : needsExec ? (
                            <small>
                                Replacing scripts requires the “Execute commands
                                as guest root” permission.
                            </small>
                        ) : current.existing > 0 ? (
                            <Label className="menu-replace-confirm">
                                <Checkbox
                                    checked={confirmed}
                                    onCheckedChange={(checked) =>
                                        approve(
                                            checked === true
                                                ? {
                                                      preview,
                                                      revision:
                                                          current.revision,
                                                  }
                                                : undefined,
                                        )
                                    }
                                />
                                <span>
                                    Replace {current.existing} existing{" "}
                                    {current.existing === 1 ? "menu" : "menus"}{" "}
                                    and permanently remove their scripts and
                                    local edits.
                                </span>
                            </Label>
                        ) : (
                            <small>No existing menus will be removed.</small>
                        )}
                        <small>
                            Menus for other applications stay untouched.
                        </small>
                    </>
                )}
            </section>
        );
    }

    return { enabled, blocked, attach, review };
}

export function ImportMenus({
    base,
    can,
    onClose,
    refresh,
}: {
    base: string;
    can: Permissions;
    onClose: () => void;
    refresh: (target: string) => void;
}) {
    const blueprint = useBlueprint(undefined, base + "/menus/import/inspect");
    const menus = useMenuImport(base, can, blueprint.preview, true);
    return (
        <FormDialog
            title="Import menus"
            icon={FileInput}
            description="Import controls and scripts from a blueprint without running its installer or restarting the instance."
            action="Import menus"
            wide
            disabled={blueprint.blocked || menus.blocked}
            onClose={onClose}
            submit={async () => {
                const upload = blueprint.packageUpload();
                menus.attach(upload);
                const result = await api<{ application_id: string | null }>(
                    base + "/menus/import",
                    "POST",
                    upload,
                );
                toast.success("Blueprint menus imported.");
                refresh(result.application_id ?? "");
            }}
        >
            <BlueprintInput state={blueprint} menusOnly />
            {menus.review()}
            <small>
                Use the package you installed. Any helper files that its scripts
                need must already be in the guest.
            </small>
        </FormDialog>
    );
}
