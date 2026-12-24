import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Box, Plus } from "lucide-react";
import { field } from "@/lib/form-data";
import { Confirm } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Choices, Text, Toggle } from "@/components/package-editor/fields";
import { Environment, type FormProps } from "./environment";
import {
    appDefaults,
    managedApplications,
    maxApplications,
    validAppKey,
    type NamedApplication,
} from "./package";

function dependsOn(
    apps: NamedApplication[],
    from: string,
    target: string,
    seen = new Set<string>(),
): boolean {
    if (from === target) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    const app = apps.find((entry) => entry.key === from);
    return (
        app?.depends_on?.some((key) => dependsOn(apps, key, target, seen)) ??
        false
    );
}

export function Applications({ model, change, disabledSections }: FormProps) {
    const apps = managedApplications(model);
    const [active, select] = useState("main");
    const [dialog, open] = useState<"add" | "rename" | "remove">();
    const close = () => open(undefined);
    const app = apps.find((entry) => entry.key === active) ?? apps[0];
    const hasMenus = model.menus?.some((menu) => menu.scope === "application");
    const linked = model.menus?.some(
        (menu) =>
            menu.scope === "application" &&
            (menu.application ?? "main") === app?.key,
    );
    const required = apps.some((other) => other.depends_on?.includes(app?.key));
    const adding = dialog === "add";

    function set(patch: Partial<NamedApplication>) {
        if (model.application) {
            change({ application: { ...model.application, ...patch } });
        } else {
            change({
                applications: apps.map((item) =>
                    item === app ? { ...item, ...patch } : item,
                ),
            });
        }
    }

    function saveKey(data: FormData) {
        const key = field(data, "key");
        if (!validAppKey.test(key))
            throw new Error(
                "Use 1–48 lowercase letters, digits, _ or -. Start with a letter.",
            );
        if (!adding && key === app.key) return;
        if (apps.some((entry) => entry.key === key))
            throw new Error("That key is already in use.");
        const next = apps.slice();
        if (adding) {
            const name = field(data, "name");
            if (!name) throw new Error("Enter an application name.");
            next.push({
                ...appDefaults,
                key,
                name,
                working_directory: "/srv/" + key,
            });
        } else {
            for (const [i, entry] of next.entries()) {
                next[i] = {
                    ...entry,
                    key: entry === app ? key : entry.key,
                    depends_on: entry.depends_on?.map((value) =>
                        value === app.key ? key : value,
                    ),
                };
            }
        }
        // Promote the legacy app and all its menus together on the first keyed edit.
        const menus = model.menus?.map((menu) => {
            if (menu.scope !== "application") return menu;
            const target = menu.application ?? "main";
            return {
                ...menu,
                application: !adding && target === app.key ? key : target,
            };
        });
        change({ application: undefined, applications: next, menus });
        select(key);
    }

    return (
        <>
            <div className="pe-section">
                <Toggle
                    label="Managed applications"
                    value={!!app}
                    disabled={!!app && hasMenus}
                    set={(enabled) => {
                        if (!enabled)
                            change({
                                application: undefined,
                                applications: undefined,
                            });
                        else if (disabledSections.applications?.length)
                            change({
                                applications: disabledSections.applications,
                            });
                        else
                            change({
                                application:
                                    disabledSections.application ?? appDefaults,
                                applications: undefined,
                            });
                    }}
                />
                {!app ? (
                    <small>
                        Enable this to define the processes vNode can start,
                        stop and monitor. A package needs an application or
                        installer.
                    </small>
                ) : (
                    <>
                        <div className="pe-row">
                            <Choices
                                label="Application"
                                value={app.key}
                                set={select}
                                options={apps.map((entry) => [
                                    entry.key,
                                    (entry.name || "Untitled") +
                                        " · " +
                                        entry.key,
                                ])}
                            />
                            <Button
                                type="button"
                                className="secondary"
                                disabled={apps.length >= maxApplications}
                                onClick={() => open("add")}
                            >
                                <Plus size={16} /> Add app
                            </Button>
                        </div>
                        <div className="pe-actions">
                            <Button
                                type="button"
                                size="sm"
                                className="secondary"
                                onClick={() => open("rename")}
                            >
                                Edit key
                            </Button>
                            {apps.length > 1 && (
                                <Button
                                    type="button"
                                    size="sm"
                                    className="secondary"
                                    disabled={linked || required}
                                    onClick={() => open("remove")}
                                >
                                    Remove app
                                </Button>
                            )}
                        </div>
                        {linked && (
                            <small>
                                Move or remove this app’s menus before removing
                                it.
                            </small>
                        )}
                        {required && (
                            <small>
                                Other apps start after this one. Remove those
                                dependencies before disabling or removing it.
                            </small>
                        )}
                    </>
                )}
            </div>
            {app && (
                <>
                    <div className="pe-section">
                        <Text
                            label="Application name"
                            value={app.name}
                            hint="api"
                            set={(name) => set({ name })}
                        />
                        <div className="pe-grid">
                            <Text
                                label="Executable"
                                value={app.executable}
                                hint="/usr/local/bin/api"
                                set={(executable) => set({ executable })}
                            />
                            <Text
                                label="Working directory"
                                value={app.working_directory}
                                hint="/srv/api"
                                set={(working_directory) =>
                                    set({ working_directory })
                                }
                            />
                        </div>
                        <Text
                            label="Arguments · one per line"
                            multi
                            value={app.arguments?.join("\n")}
                            hint={"--port\n8080"}
                            set={(v) =>
                                set({ arguments: v ? v.split("\n") : [] })
                            }
                        />
                        <div className="pe-grid">
                            <Text
                                label="User"
                                value={app.user}
                                hint="Guest default"
                                set={(v) => set({ user: v || undefined })}
                            />
                            <Text
                                label="Group"
                                value={app.group}
                                hint="User default"
                                set={(v) => set({ group: v || undefined })}
                            />
                        </div>
                        <Text
                            label="Stop command"
                            value={app.stop_command}
                            hint="Optional input before shutdown"
                            set={(v) => set({ stop_command: v || undefined })}
                        />
                    </div>
                    <StartupSettings
                        apps={apps}
                        app={app}
                        required={required}
                        set={set}
                    />
                    <Environment
                        key={app.key}
                        values={app.environment}
                        set={(environment) => set({ environment })}
                    />
                </>
            )}
            <AnimatePresence>
                {(adding || dialog === "rename") && (
                    <FormDialog
                        key="key"
                        title={
                            adding ? "New application" : "Edit application key"
                        }
                        icon={Box}
                        action={adding ? "Add app" : "Save key"}
                        onClose={close}
                        submit={async (data) => saveKey(data)}
                    >
                        {adding && (
                            <Label>
                                Application name
                                <Input
                                    name="name"
                                    required
                                    maxLength={100}
                                    placeholder="Database"
                                />
                            </Label>
                        )}
                        <Label>
                            Key
                            <Input
                                name="key"
                                defaultValue={adding ? "" : app.key}
                                placeholder="database"
                                spellCheck={false}
                                autoComplete="off"
                                maxLength={48}
                                required
                            />
                            <small>
                                Use a stable key for menus and startup order.
                                Changing it creates a different app on reinstall
                                and leaves the old one in place.
                            </small>
                        </Label>
                    </FormDialog>
                )}
                {dialog === "remove" && app && (
                    <Confirm
                        key="remove"
                        title={"Remove " + app.name + "?"}
                        description="This removes the app configuration from this blueprint. Existing instances keep their applications."
                        action="Remove"
                        onClose={close}
                        onConfirm={() => {
                            const remaining = apps.filter(
                                (entry) => entry !== app,
                            );
                            change({ applications: remaining });
                            select(remaining[0].key);
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function StartupSettings({
    apps,
    app,
    required,
    set,
}: {
    apps: NamedApplication[];
    app: NamedApplication;
    required: boolean;
    set: (patch: Partial<NamedApplication>) => void;
}) {
    function toggleDependency(key: string, enabled: boolean) {
        const next = (app.depends_on ?? []).filter((entry) => entry !== key);
        if (enabled) next.push(key);
        set({ depends_on: next.length ? next : undefined });
    }

    return (
        <div className="pe-section">
            <Toggle
                label="Start automatically after installation"
                value={app.start_automatically}
                disabled={required}
                set={(enabled) =>
                    set({
                        start_automatically: enabled,
                        depends_on: enabled ? app.depends_on : undefined,
                    })
                }
            />
            {app.start_automatically && apps.length > 1 && (
                <>
                    <h3>Start after</h3>
                    <small>
                        Choose which apps vNode starts first. Each service may
                        still need time to accept connections.
                    </small>
                    {apps.map((other) => {
                        if (other === app) return null;
                        const checked =
                            app.depends_on?.includes(other.key) ?? false;
                        let reason = "";
                        if (!checked && !other.start_automatically)
                            reason = " (manual start)";
                        else if (
                            !checked &&
                            dependsOn(apps, other.key, app.key)
                        )
                            reason = " (would create a cycle)";
                        return (
                            <Toggle
                                key={other.key}
                                label={
                                    (other.name || "Untitled") +
                                    " · " +
                                    other.key +
                                    reason
                                }
                                value={checked}
                                disabled={!!reason}
                                set={(enabled) =>
                                    toggleDependency(other.key, enabled)
                                }
                            />
                        );
                    })}
                </>
            )}
        </div>
    );
}
