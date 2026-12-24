"use client";

import { useState, type ReactNode } from "react";
import { field, optional } from "@/lib/form-data";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/forms/form-dialog";
import { type Item, type Kind, kinds, scripted, writable } from "./types";

export function Names({
    entry,
    separator,
    maxDescription = 2048,
}: {
    maxDescription?: number;
    entry?: { name?: string | null; description?: string | null };
    separator?: boolean;
}) {
    return (
        <>
            <Label>
                Name
                <Input
                    name="name"
                    placeholder={
                        separator ? "Optional heading" : "Application settings"
                    }
                    required={!separator}
                    maxLength={50}
                    defaultValue={entry?.name ?? ""}
                />
            </Label>
            <Label>
                Description
                <Input
                    name="description"
                    maxLength={maxDescription}
                    placeholder="Optional"
                    defaultValue={entry?.description ?? ""}
                />
            </Label>
        </>
    );
}

export type ItemFields = Omit<Item, "id" | "position" | "updated_at">;

function itemOptions(data: FormData, type: Kind, item?: ItemFields) {
    const options = item?.type === type ? { ...item.options } : {};
    if (type === "select") {
        options.choices = String(data.get("choices") ?? "")
            .split(/\r?\n/)
            .filter((s) => s.trim());
        if (
            !options.choices.length ||
            options.choices.some((choice) => new Blob([choice]).size > 4096)
        )
            throw new Error("Provide nonempty choices up to 4096 bytes each.");
    }
    if (type === "input_int" || type === "slider") {
        for (const key of ["min", "max", "step"] as const) {
            const value = field(data, key);
            if (value && !Number.isSafeInteger(Number(value)))
                throw new Error("Use a safe whole number for " + key + ".");
            if (value) options[key] = Number(value);
            else delete options[key];
        }
        const min =
            options.min ?? (type === "slider" ? 0 : Number.MIN_SAFE_INTEGER);
        const max =
            options.max ?? (type === "slider" ? 100 : Number.MAX_SAFE_INTEGER);
        if (
            min > max ||
            (type === "slider" && min === max) ||
            (options.step ?? 1) < 1
        )
            throw new Error("Check the range and use a positive step.");
    }
    return options;
}

export function ItemForm({
    item,
    canScript,
    close,
    disabled,
    scriptEditor,
    save,
    packaged,
}: {
    item?: ItemFields;
    canScript: boolean;
    close: () => void;
    disabled?: boolean;
    scriptEditor: ReactNode;
    save: (item: ItemFields, data: FormData) => void | Promise<void>;
    packaged?: boolean;
}) {
    const [type, setType] = useState<Kind>(
        item?.type ?? (canScript ? "bool" : "label"),
    );
    const [custom, setCustom] = useState(!!item?.accent_color);
    const [confirm, setConfirm] = useState(item?.confirm ?? false);
    const [danger, setDanger] = useState(item?.destructive ?? false);
    const needsScript = scripted(type);
    const hasScript = !!item && scripted(item.type);
    const action = writable(type) || type === "button";
    const replacing = hasScript && !needsScript;
    return (
        <FormDialog
            title={item ? "Edit item" : "Add item"}
            action={item ? "Save" : "Add item"}
            onClose={close}
            disabled={disabled}
            wide
            confirmation={
                !packaged && replacing ? (item.name ?? "Remove") : undefined
            }
            submit={async (data) => {
                const name = optional(data, "name") ?? null;
                if (!name && type !== "separator")
                    throw new Error("Enter an item name.");
                await save(
                    {
                        name,
                        description: optional(data, "description") ?? null,
                        type,
                        options: itemOptions(data, type, item),
                        accent_color: custom
                            ? field(data, "accent_color").slice(1)
                            : null,
                        timeout_seconds: needsScript
                            ? Number(field(data, "timeout"))
                            : 30,
                        confirm: action && confirm,
                        confirmation_msg:
                            action && confirm
                                ? (optional(data, "message") ?? null)
                                : null,
                        destructive: action && confirm && danger,
                    },
                    data,
                );
            }}
        >
            <Label>
                Item type
                <NativeSelect
                    value={type}
                    onChange={(event) => setType(event.target.value as Kind)}
                >
                    {(Object.keys(kinds) as Kind[]).map((k) => (
                        <option
                            key={k}
                            value={k}
                            disabled={!canScript && scripted(k)}
                        >
                            {kinds[k]}
                        </option>
                    ))}
                </NativeSelect>
                {!canScript && (
                    <small>
                        Editing scripts also requires permission to run
                        commands.
                    </small>
                )}
            </Label>
            <Names
                entry={item}
                maxDescription={1000}
                separator={type === "separator"}
            />
            {replacing && (
                <small>
                    {packaged
                        ? "The script will stay in Files when you unlink it."
                        : "Saving this item as static content will permanently remove its script."}
                </small>
            )}
            {type === "select" && (
                <Label>
                    Choices, one per line
                    <Textarea
                        name="choices"
                        rows={3}
                        required
                        defaultValue={
                            item?.type === "select"
                                ? item.options.choices?.join("\n")
                                : ""
                        }
                        placeholder={"Automatic\nManual"}
                    />
                </Label>
            )}
            {(type === "input_int" || type === "slider") && (
                <div className="guest-grid">
                    {(["min", "max", "step"] as const).map((key) => (
                        <Label key={key}>
                            {
                                {
                                    min: "Minimum",
                                    max: "Maximum",
                                    step: "Step",
                                }[key]
                            }
                            <Input
                                name={key}
                                type="number"
                                step={1}
                                min={key === "step" ? 1 : undefined}
                                defaultValue={
                                    item?.type === type
                                        ? item.options[key]
                                        : undefined
                                }
                                placeholder={
                                    key === "step"
                                        ? "1"
                                        : type === "slider"
                                          ? key === "min"
                                              ? "0"
                                              : "100"
                                          : "Optional"
                                }
                            />
                        </Label>
                    ))}
                </div>
            )}
            <Label className="guest-toggle">
                Custom accent{" "}
                <Switch checked={custom} onCheckedChange={setCustom} />
            </Label>
            {custom && (
                <Input
                    type="color"
                    aria-label="Accent color"
                    name="accent_color"
                    defaultValue={"#" + (item?.accent_color ?? "4767e8")}
                />
            )}
            {needsScript && (
                <>
                    {scriptEditor}
                    <small>
                        Runs as guest root using /bin/sh.{" "}
                        {type === "button"
                            ? "A click passes run as $1."
                            : writable(type)
                              ? 'Read on get. Save on set using "$2" as the new value. Print the current value on get.'
                              : type === "progress"
                                ? "On get, print a percentage from 0 to 100."
                                : "On get, print the value to display."}
                    </small>
                    <Label>
                        Timeout in seconds
                        <Input
                            type="number"
                            name="timeout"
                            required
                            min={1}
                            max={300}
                            defaultValue={item?.timeout_seconds ?? 30}
                        />
                    </Label>
                </>
            )}
            {action && (
                <Label className="guest-toggle">
                    Require confirmation{" "}
                    <Switch checked={confirm} onCheckedChange={setConfirm} />
                </Label>
            )}
            {action && confirm && (
                <>
                    <Label>
                        Confirmation message
                        <Input
                            name="message"
                            placeholder="Use the default message"
                            maxLength={500}
                            defaultValue={item?.confirmation_msg ?? ""}
                        />
                    </Label>
                    <Label className="guest-toggle">
                        Destructive action{" "}
                        <Switch checked={danger} onCheckedChange={setDanger} />
                    </Label>
                </>
            )}
        </FormDialog>
    );
}
