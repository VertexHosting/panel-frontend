"use client";

import { useState, useEffect } from "react";
import { FileArchive, FileUp, LoaderCircle, X } from "lucide-react";
import { byteLimit, byteLimits } from "@/lib/sizes";
import { Permission, hasPermission } from "@/lib/permissions";
import { api } from "@/lib/api";
import { parseObject } from "@/lib/form-data";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/features/auth/session";
import {
    BlueprintLibrary,
    type SavedBlueprint,
} from "@/features/blueprints/blueprint-library";

type Variable = {
    name: string;
    description: string | null;
    type: "string" | "integer" | "boolean";
    default: string | null;
    min: string | null;
    max: string | null;
    choices: string[];
    editable: boolean;
};

export type Requirements = {
    memory_mib?: number | null;
    storage_mib?: number | null;
    vcpus?: number | null;
};

export type Preview = {
    sha256?: string;
    blueprint: {
        name: string;
        version: string;
        identifier: string;
        description: string | null;
        author?: string | null;
    };
    environment: {
        image: string;
        instance_type: string | null;
        architecture: string | null;
    } | null;
    requirements: Requirements | null;
    network: {
        ports: { name: string; port: number; protocol: string }[];
    } | null;
    variables: Record<string, Variable>;
    installer: string | null;
    application: string | null;
    applications?: {
        key: string;
        name: string;
        start_automatically: boolean;
        depends_on: string[];
    }[];
    menus?: {
        name: string;
        scope: "instance" | "application";
        application?: string | null;
        items: number;
        has_scripts: boolean;
    }[];
};

export function useBlueprint(
    initial?: SavedBlueprint,
    inspectPath = "/blueprints/inspect",
) {
    const [selection, setSelection] = useState<
        File | SavedBlueprint | undefined
    >(initial);
    const [preview, setPreview] = useState<Preview>();
    const [error, setError] = useState("");
    const [json, setJson] = useState<string>();
    const busy = !!selection && !preview && !error;
    const active = !!selection || json !== undefined;
    const saved = selection && "id" in selection ? selection : undefined;
    const file = selection && !("id" in selection) ? selection : undefined;

    function select(source?: File | SavedBlueprint) {
        setError("");
        setPreview(undefined);
        setSelection(source);
        setJson(undefined);
    }

    useEffect(() => {
        if (!selection) return;
        let current = true;
        async function inspect(source: File | SavedBlueprint) {
            if ("id" in source) {
                const current = await api<Preview>("/blueprints/" + source.id);
                if (current.sha256 !== source.sha256)
                    throw new Error(
                        "This package changed. Select it again to review the latest version.",
                    );
                return current;
            }
            if (
                !/\.vbp$/i.test(source.name) ||
                source.size > byteLimits.blueprintUpload
            ) {
                throw new Error(
                    `Choose a .vbp file up to ${byteLimit(byteLimits.blueprintUpload)}.`,
                );
            }
            const form = new FormData();
            form.set("blueprint", source);
            return api<Preview>(inspectPath, "POST", form);
        }
        void inspect(selection)
            .then((value) => {
                if (current) setPreview(value);
            })
            .catch((reason) => {
                if (current) setError((reason as Error).message);
            });
        return () => {
            current = false;
        };
    }, [selection, inspectPath]);

    function packageUpload() {
        if (!selection || !preview)
            throw new Error("Select a valid blueprint first.");
        const upload = new FormData();
        if ("id" in selection) {
            if (!preview.sha256)
                throw new Error(
                    "Reopen the saved package to confirm its contents.",
                );
            upload.set("blueprint_id", selection.id);
            upload.set("blueprint_sha256", preview.sha256);
        } else upload.set("blueprint", selection);
        return upload;
    }

    function payload(data: FormData, instance?: Record<string, unknown>) {
        if (!active) return instance;
        if (json !== undefined) {
            const provisioning = parseObject(json);
            if (!provisioning) throw new Error("Enter resolved instructions.");
            return { ...instance, provisioning };
        }
        if (!preview) throw new Error("Select a valid blueprint first.");
        const upload = packageUpload();
        const variables = Object.entries(preview.variables)
            .filter(([, variable]) => variable.editable)
            .map(([key]) => [key, String(data.get("vbp:" + key) ?? "")]);
        upload.set("variables", JSON.stringify(Object.fromEntries(variables)));
        if (instance) upload.set("instance", JSON.stringify(instance));
        return upload;
    }

    return {
        file,
        saved,
        preview,
        error,
        json,
        setJson,
        busy,
        active,
        clear: () => select(),
        select,
        payload,
        packageUpload,
        blocked: busy || !!error || (json !== undefined && !json.trim()),
    };
}

function VariableField({ id, variable }: { id: string; variable: Variable }) {
    const choices = variable.choices.length
        ? variable.choices
        : variable.type === "boolean"
          ? ["true", "false"]
          : [];
    const props = {
        name: "vbp:" + id,
        defaultValue: variable.default ?? "",
        required: variable.default === null,
        disabled: !variable.editable,
    };
    return (
        <Label>
            {variable.name}
            <small>
                {id}
                {variable.editable ? "" : " · Read only"}
            </small>
            {choices.length ? (
                <NativeSelect {...props}>
                    {variable.default === null && (
                        <option value="" disabled>
                            Choose a value
                        </option>
                    )}
                    {choices.map((choice) => (
                        <option key={choice} value={choice}>
                            {choice}
                        </option>
                    ))}
                </NativeSelect>
            ) : variable.type === "integer" ? (
                <Input
                    {...props}
                    type="number"
                    step={1}
                    min={variable.min ?? undefined}
                    max={variable.max ?? undefined}
                    required
                />
            ) : variable.default?.includes("\n") ? (
                <Textarea {...props} spellCheck={false} />
            ) : (
                <Input {...props} autoComplete="off" spellCheck={false} />
            )}
            {variable.description && <small>{variable.description}</small>}
        </Label>
    );
}

export function BlueprintInput({
    state,
    reinstall = false,
    menusOnly = false,
}: {
    state: ReturnType<typeof useBlueprint>;
    reinstall?: boolean;
    menusOnly?: boolean;
}) {
    const { preview, file, saved, busy, json, active } = state;
    const { access } = useAuth();
    const [browse, setBrowse] = useState(false);
    const canBrowse =
        hasPermission(access, Permission.AdminAccess) &&
        hasPermission(access, Permission.BlueprintsView) &&
        hasPermission(access, Permission.BlueprintsUse);
    const ports = preview?.network?.ports ?? [];
    return (
        <section className="blueprint-input">
            <div className="guest-bar">
                <strong>Blueprint</strong>
                {canBrowse && !active && (
                    <Button
                        type="button"
                        variant="link"
                        onClick={() => setBrowse(!browse)}
                    >
                        {browse ? "Upload a file" : "Choose from library"}
                    </Button>
                )}
                {active && (
                    <Button
                        type="button"
                        className="icon-button"
                        disabled={busy}
                        aria-label="Remove blueprint"
                        onClick={state.clear}
                    >
                        <X size={16} />
                    </Button>
                )}
            </div>
            {!active && (
                <>
                    {canBrowse && browse ? (
                        <BlueprintLibrary compact onSelect={state.select} />
                    ) : (
                        <Label className="blueprint-picker">
                            <FileUp size={19} />
                            Choose a .vbp file
                            <input
                                type="file"
                                accept=".vbp"
                                onChange={(e) => {
                                    const upload = e.target.files?.[0];
                                    if (upload) state.select(upload);
                                }}
                            />
                        </Label>
                    )}
                    {!menusOnly && (
                        <div className="guest-bar">
                            <small>
                                {reinstall
                                    ? "Leave empty to reuse the current installer."
                                    : canBrowse && browse
                                      ? "Select a package to review its settings."
                                      : `One-time upload · Up to ${byteLimit(byteLimits.blueprintUpload)}`}
                            </small>
                            <Button
                                type="button"
                                variant="link"
                                onClick={() => state.setJson("")}
                            >
                                Use resolved JSON
                            </Button>
                        </div>
                    )}
                </>
            )}
            {json !== undefined && (
                <Label>
                    Resolved provisioning JSON
                    <Textarea
                        required
                        value={json}
                        onChange={(event) => state.setJson(event.target.value)}
                    />
                </Label>
            )}
            {(file || saved) && (
                <div className="guest-tools" role="status">
                    {busy ? (
                        <LoaderCircle className="spin" size={16} />
                    ) : (
                        <FileArchive size={16} />
                    )}
                    {busy && "Inspecting "}
                    {saved
                        ? saved.filename + " · " + saved.sha256.slice(0, 10)
                        : file?.name}
                </div>
            )}
            {state.error && <ErrorNotice message={state.error} />}
            {preview && (
                <>
                    <div>
                        <strong>
                            {preview.blueprint.name} ·{" "}
                            {preview.blueprint.version}
                        </strong>
                        <small>{preview.blueprint.identifier}</small>
                        {preview.blueprint.description && (
                            <small>{preview.blueprint.description}</small>
                        )}
                        {!menusOnly && preview.installer && (
                            <small>Installer · {preview.installer}</small>
                        )}
                        {preview.applications?.map((app) => (
                            <small key={app.key}>
                                {app.name} · {app.key}
                                {app.start_automatically
                                    ? app.depends_on.length
                                        ? " · Starts after " +
                                          app.depends_on.join(", ")
                                        : " · Starts automatically"
                                    : " · Manual start"}
                            </small>
                        ))}
                        {!preview.applications?.length &&
                            preview.application && (
                                <small>
                                    Application · {preview.application}
                                </small>
                            )}
                        {!reinstall &&
                            !menusOnly &&
                            preview.menus?.map((menu, index) => (
                                <small key={index}>
                                    {menu.scope === "instance"
                                        ? "Instance"
                                        : (menu.application ??
                                          "Application")}{" "}
                                    menu · {menu.name}
                                    {" · "}
                                    {menu.items}{" "}
                                    {menu.items === 1 ? "item" : "items"}
                                    {menu.has_scripts &&
                                        " · Includes guest scripts"}
                                </small>
                            ))}
                        {!menusOnly && preview.environment && (
                            <small>
                                {reinstall
                                    ? "Suggested image"
                                    : "Image defaults applied"}{" "}
                                · {preview.environment.image}
                                {reinstall &&
                                    " · Reinstall keeps your existing guest."}
                            </small>
                        )}
                        {!menusOnly && ports.length > 0 && (
                            <small>
                                Listening ports ·{" "}
                                {ports
                                    .map(
                                        (p) =>
                                            p.name +
                                            " " +
                                            p.port +
                                            "/" +
                                            p.protocol,
                                    )
                                    .join(", ")}
                                {reinstall &&
                                    " · Reinstall keeps current allocations."}
                            </small>
                        )}
                    </div>
                    {!menusOnly &&
                        Object.entries(preview.variables).map(
                            ([key, variable]) => (
                                <VariableField
                                    key={key}
                                    id={key}
                                    variable={variable}
                                />
                            ),
                        )}
                </>
            )}
            {!menusOnly && (preview || json !== undefined) && (
                <small>
                    Only install trusted blueprints. The guest starts
                    automatically and installer scripts run as root.
                </small>
            )}
        </section>
    );
}
