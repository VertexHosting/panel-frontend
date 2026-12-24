import { useEffect, useState } from "react";
import { byteLimit, byteLimits } from "@/lib/sizes";
import { field } from "@/lib/form-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Entry } from "@/components/package-editor/entry";
import {
    ItemForm,
    type ItemFields,
} from "@/features/instances/menus/item-form";
import { scripted } from "@/features/instances/menus/types";
import {
    checkFiles,
    freeScriptPath,
    menuScripts,
    type BlueprintItem,
    type Manifest,
} from "./package";

// The live form uses JSON numbers. The package editor keeps TOML integers
// as bigint so a slider step of 1 never becomes a floating-point 1.0.
function toFields(item: BlueprintItem): ItemFields {
    const { min, max, step, choices } = item.options ?? {};
    return {
        type: item.type,
        name: item.name ?? null,
        description: item.description ?? null,
        timeout_seconds: Number(item.timeout_seconds ?? 30),
        accent_color: item.accent_color ?? null,
        confirm: !!item.confirm,
        destructive: !!item.destructive,
        confirmation_msg: item.confirmation_msg ?? null,
        options: {
            choices: item.type === "select" ? choices : undefined,
            min: min === undefined ? undefined : Number(min),
            max: max === undefined ? undefined : Number(max),
            step: step === undefined ? undefined : Number(step),
        },
    };
}

function toItem(
    fields: ItemFields,
    script: string | undefined,
    previous?: BlueprintItem,
): BlueprintItem {
    const options =
        previous?.type === fields.type ? { ...previous.options } : {};
    if (fields.type === "select") options.choices = fields.options.choices;
    if (fields.type === "slider" || fields.type === "input_int") {
        for (const key of ["min", "max", "step"] as const) {
            const value = fields.options[key];
            if (value === undefined) delete options[key];
            else options[key] = BigInt(value);
        }
    }
    return {
        type: fields.type,
        name: fields.name ?? undefined,
        description: fields.description ?? undefined,
        script,
        timeout_seconds:
            script && fields.timeout_seconds !== 30
                ? BigInt(fields.timeout_seconds)
                : undefined,
        options: Object.keys(options).length ? options : undefined,
        accent_color: fields.accent_color ?? undefined,
        confirm: fields.confirm || undefined,
        confirmation_msg: fields.confirmation_msg ?? undefined,
        destructive: fields.destructive || undefined,
    };
}

function checkScript(source: string) {
    if (
        !source.trim() ||
        source.includes("\0") ||
        new Blob([source]).size > byteLimits.menuScript
    )
        throw new Error(
            `Provide a nonempty UTF-8 script up to ${byteLimit(byteLimits.menuScript)} without NUL characters.`,
        );
}

export function BlueprintItemEditor({
    item,
    model,
    files,
    installation,
    close,
    save,
}: {
    item?: BlueprintItem;
    model: Manifest;
    files: Entry[];
    installation?: Manifest["installation"];
    close: () => void;
    save: (item: BlueprintItem, files: Entry[]) => void;
}) {
    const reserved = [installation?.script, ...(installation?.assets ?? [])];
    const scripts = files.filter(
        ({ path }) => path.startsWith("Scripts/") && !reserved.includes(path),
    );
    const [path, setPath] = useState(item?.script ?? "");
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [loaded, setLoaded] = useState<{ file: Entry; source: string }>();
    const [error, setError] = useState("");
    const file = scripts.find((entry) => entry.path === path);
    const shared =
        !!file &&
        menuScripts(model).filter((link) => link === path).length >
            Number(item?.script === path);
    const original = loaded && loaded.file === file ? loaded.source : undefined;
    const source = drafts[path] ?? original ?? "";
    useEffect(() => {
        if (!file) return;
        let active = true;
        setError("");
        void file.data
            .arrayBuffer()
            .then((bytes) => {
                const text = new TextDecoder("utf-8", {
                    fatal: true,
                    ignoreBOM: true,
                }).decode(bytes);
                if (active) setLoaded({ file, source: text });
            })
            .catch(() => {
                if (active)
                    setError(
                        "Choose a UTF-8 script or replace this file in Files.",
                    );
            });
        return () => {
            active = false;
        };
    }, [file]);

    function submit(fields: ItemFields, data: FormData) {
        if (!scripted(fields.type))
            return save(toItem(fields, undefined, item), files);
        if (path && (!file || original === undefined))
            throw new Error("Select an available script or create a new one.");
        checkScript(source);

        let target = path;
        let next = files;
        if (file) {
            if (!shared && source !== original)
                next = files.map((entry) =>
                    entry === file ? { path, data: new Blob([source]) } : entry,
                );
        } else {
            const base =
                fields.name
                    ?.replace(/[^a-zA-Z0-9_-]+/g, "-")
                    .replace(/^-+|-+$/g, "") || "item";
            target =
                field(data, "script_path") ||
                freeScriptPath(files, "Scripts/Menus/" + base);
            if (!target.startsWith("Scripts/") || reserved.includes(target))
                throw new Error(
                    "Use a path under Scripts/ that isn't used by the installer.",
                );
            next = [...files, { path: target, data: new Blob([source]) }];
        }
        checkFiles(next);
        save(toItem(fields, target, item), next);
    }

    return (
        <ItemForm
            item={item && toFields(item)}
            packaged
            canScript
            close={close}
            save={submit}
            scriptEditor={
                <>
                    <Label>
                        Script file
                        <NativeSelect
                            value={path}
                            onChange={(event) => setPath(event.target.value)}
                        >
                            <option value="">Create a new script</option>
                            {path && !file && (
                                <option value={path} disabled>
                                    {path} (unavailable)
                                </option>
                            )}
                            {scripts.map(({ path }) => (
                                <option key={path} value={path}>
                                    {path}
                                </option>
                            ))}
                        </NativeSelect>
                    </Label>
                    {!path && (
                        <Label>
                            Path in package
                            <Input
                                name="script_path"
                                maxLength={240}
                                placeholder="Auto-generate under Scripts/Menus/"
                                spellCheck={false}
                            />
                        </Label>
                    )}
                    {shared && (
                        <div className="pe-bar">
                            <small>
                                This file is shared. Edit it in Files to change
                                all linked items.
                            </small>
                            <Button
                                type="button"
                                className="secondary"
                                size="sm"
                                disabled={original === undefined}
                                onClick={() => {
                                    setDrafts({ ...drafts, "": source });
                                    setPath("");
                                }}
                            >
                                Make a copy
                            </Button>
                        </div>
                    )}
                    {path && (!file || error) ? (
                        <small role="alert">
                            {file
                                ? error
                                : "Choose another file or create a script."}
                        </small>
                    ) : (
                        <Label>
                            Shell script
                            <Textarea
                                className="pe-menu-script"
                                value={source}
                                onChange={(event) =>
                                    setDrafts({
                                        ...drafts,
                                        [path]: event.target.value,
                                    })
                                }
                                disabled={!!file && original === undefined}
                                readOnly={shared}
                                placeholder={
                                    file ? "Reading script…" : "#!/bin/sh"
                                }
                                required
                                rows={7}
                                spellCheck={false}
                                autoCapitalize="off"
                                autoCorrect="off"
                            />
                        </Label>
                    )}
                </>
            }
        />
    );
}
