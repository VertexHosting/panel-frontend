"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    ArrowDown,
    ArrowUp,
    Ellipsis,
    Pencil,
    Trash2,
    SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useData } from "@/lib/data";
import { field, optional } from "@/lib/instances";
import { Confirm, ErrorNotice } from "../../common";
import { Button } from "../../ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { NativeSelect } from "../../ui/native-select";
import { Switch } from "../../ui/switch";
import { Textarea } from "../../ui/textarea";
import { Form } from "../forms";
import {
    type Item,
    type Menu,
    type Kind,
    kinds,
    scripted,
    writable,
} from "./types";

export function Options({
    path,
    name,
    position,
    total,
    menu,
    edit,
    refresh,
}: {
    path: string;
    name: string;
    position: number;
    total: number;
    menu?: boolean;
    edit?: () => void;
    refresh: () => Promise<void>;
}) {
    const [deleting, setDeleting] = useState(false);
    const [busy, setBusy] = useState(false);
    async function move(to: number) {
        setBusy(true);
        try {
            await api(path + "/position", "PUT", { position: to });
            await refresh();
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    }
    if (!edit && total < 2) return <small>Script access required</small>;
    return (
        <>
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                    <Button
                        disabled={busy}
                        className="icon-button"
                        aria-label={name + " options"}
                    >
                        <Ellipsis />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="menu-content" align="end">
                    {edit && (
                        <DropdownMenuItem className="menu-item" onSelect={edit}>
                            <Pencil />
                            Edit {menu ? "menu" : "item"}
                        </DropdownMenuItem>
                    )}
                    {position > 0 && (
                        <DropdownMenuItem
                            className="menu-item"
                            onSelect={() => void move(position - 1)}
                        >
                            <ArrowUp />
                            Move up
                        </DropdownMenuItem>
                    )}
                    {position < total - 1 && (
                        <DropdownMenuItem
                            className="menu-item"
                            onSelect={() => void move(position + 1)}
                        >
                            <ArrowDown />
                            Move down
                        </DropdownMenuItem>
                    )}
                    {edit && (
                        <DropdownMenuItem
                            variant="destructive"
                            className="menu-item"
                            onSelect={() => setDeleting(true)}
                        >
                            <Trash2 />
                            Delete
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
            <AnimatePresence>
                {deleting && (
                    <Confirm
                        title={"Delete " + name + "?"}
                        action="Delete"
                        description={
                            menu
                                ? "This removes the menu, its controls and their scripts. This cannot be undone."
                                : "This permanently removes this item and its script, if any."
                        }
                        confirmation={menu ? name : undefined}
                        onClose={() => setDeleting(false)}
                        onConfirm={async () => {
                            await api(path, "DELETE");
                            await refresh();
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function Names({
    entry,
    separator,
}: {
    entry?: Item | Menu;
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
                    placeholder="Optional"
                    defaultValue={entry?.description ?? ""}
                />
            </Label>
        </>
    );
}

export function MenuEditor({
    path,
    menu,
    close,
    saved,
}: {
    path: string;
    menu?: Menu;
    close: () => void;
    saved: (id: string) => Promise<void>;
}) {
    return (
        <Form
            title={menu ? "Edit menu" : "New menu"}
            icon={SlidersHorizontal}
            action={menu ? "Save" : "Create menu"}
            onClose={close}
            submit={async (data) => {
                const result = await api<Menu>(path, menu ? "PUT" : "POST", {
                    name: field(data, "name"),
                    description: optional(data, "description"),
                });
                await saved(menu ? menu.id : result.id);
            }}
        >
            <Names entry={menu} />
        </Form>
    );
}

function itemOptions(data: FormData, type: Kind, item?: Item) {
    const options = item?.type === type ? { ...item.options } : {};
    if (type === "select") {
        options.choices = String(data.get("choices") ?? "")
            .split(/\r?\n/)
            .filter((s) => s.trim());
    }
    if (type === "input_int" || type === "slider") {
        for (const key of ["min", "max", "step"] as const) {
            const value = field(data, key);
            if (value) options[key] = Number(value);
            else delete options[key];
        }
    }
    return options;
}

export function ItemEditor({
    path,
    item,
    close,
    saved,
    canScript,
}: {
    path: string;
    item?: Item;
    close: () => void;
    saved: () => Promise<void>;
    canScript: boolean;
}) {
    const url = item ? path + "/" + item.id : path;
    const [type, setType] = useState<Kind>(
        item?.type ?? (canScript ? "bool" : "label"),
    );
    const [custom, setCustom] = useState(!!item?.accent_color);
    const [confirm, setConfirm] = useState(item?.confirm ?? false);
    const [danger, setDanger] = useState(item?.destructive ?? false);
    const needsScript = scripted(type);
    const hasScript = !!item && scripted(item.type);
    const source = useData<string>(
        canScript && hasScript ? url + "/script" : null,
    );
    const action = writable(type) || type === "button";
    const replacing = hasScript && !needsScript;
    const [draft, setDraft] = useState<string>();
    const script = draft ?? source.data ?? "";
    return (
        <Form
            title={item ? "Edit item" : "Add item"}
            action={item ? "Save" : "Add item"}
            onClose={close}
            disabled={hasScript && (source.loading || !!source.error)}
            wide
            confirmation={replacing ? (item.name ?? "Remove") : undefined}
            submit={async (data) => {
                if (
                    needsScript &&
                    (!script.trim() || new Blob([script]).size > 256 * 1024)
                ) {
                    throw new Error("Provide a script of up to 256 KiB.");
                }
                const payload = {
                    name: optional(data, "name"),
                    description: optional(data, "description"),
                    type,
                    options: itemOptions(data, type, item),
                    accent_color: custom
                        ? field(data, "accent_color").slice(1)
                        : null,
                    script: needsScript ? script : null,
                    timeout_seconds: needsScript
                        ? Number(field(data, "timeout"))
                        : 30,
                    confirm: action && confirm,
                    confirmation_msg:
                        action && confirm ? optional(data, "message") : null,
                    destructive: action && confirm && danger,
                };
                await api(url, item ? "PUT" : "POST", payload);
                await saved();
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
            <Names entry={item} separator={type === "separator"} />
            {replacing && (
                <small>
                    Saving this item as static content will permanently remove
                    its script.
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
            {source.error && (
                <ErrorNotice message={source.error} retry={source.refresh} />
            )}
            {needsScript && (
                <>
                    <Label>
                        Shell script
                        <Textarea
                            required
                            className="menu-script"
                            spellCheck={false}
                            autoCapitalize="off"
                            value={script}
                            onChange={(e) => setDraft(e.target.value)}
                            disabled={hasScript && source.loading}
                            placeholder={
                                hasScript && source.loading
                                    ? "Loading script…"
                                    : "#!/bin/sh"
                            }
                            rows={7}
                        />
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
                    </Label>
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
        </Form>
    );
}
