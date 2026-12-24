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
import { byteLimit, byteLimits } from "@/lib/sizes";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { field, optional } from "@/lib/form-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormDialog } from "@/components/forms/form-dialog";
import { type Item, type Menu, scripted } from "./types";
import { ItemForm, Names } from "./item-form";

export function MenuActions({
    name,
    position,
    total,
    menu,
    busy,
    edit,
    move,
    remove,
}: {
    name: string;
    position: number;
    total: number;
    menu?: boolean;
    busy?: boolean;
    edit?: () => void;
    move: (to: number) => void;
    remove: () => void;
}) {
    return (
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
                        onSelect={remove}
                    >
                        <Trash2 />
                        Delete
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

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
            <MenuActions
                name={name}
                position={position}
                total={total}
                menu={menu}
                busy={busy}
                edit={edit}
                move={move}
                remove={() => setDeleting(true)}
            />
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
        <FormDialog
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
        </FormDialog>
    );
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
    const hasScript = !!item && scripted(item.type);
    const source = useApiData<string>(
        canScript && hasScript ? url + "/script" : null,
    );
    const [draft, setDraft] = useState<string>();
    const script = draft ?? source.data ?? "";
    return (
        <ItemForm
            item={item}
            canScript={canScript}
            close={close}
            disabled={hasScript && (source.loading || !!source.error)}
            scriptEditor={
                <>
                    {source.error && (
                        <ErrorNotice
                            message={source.error}
                            retry={source.refresh}
                        />
                    )}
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
                    </Label>
                </>
            }
            save={async (fields) => {
                const needsScript = scripted(fields.type);
                if (
                    needsScript &&
                    (!script.trim() ||
                        new Blob([script]).size > byteLimits.menuScript)
                )
                    throw new Error(
                        `Provide a script of up to ${byteLimit(byteLimits.menuScript)}.`,
                    );
                await api(url, item ? "PUT" : "POST", {
                    ...fields,
                    script: needsScript ? script : null,
                });
                await saved();
            }}
        />
    );
}
