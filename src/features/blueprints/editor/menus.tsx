import { useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    AppWindow,
    Box,
    ChevronDown,
    Plus,
    SlidersHorizontal,
    SquareTerminal,
} from "lucide-react";
import { byteLimit, byteLimits } from "@/lib/sizes";
import { field, optional } from "@/lib/form-data";
import { Confirm } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { MenuActions } from "@/features/instances/menus/menu-editor";
import { Names } from "@/features/instances/menus/item-form";
import { kinds, scripted } from "@/features/instances/menus/types";
import type { FilesProps } from "./files";
import { BlueprintItemEditor } from "./menu-item";
import {
    managedApplications,
    writeManifest,
    type BlueprintItem,
    type BlueprintMenu,
    type Manifest,
} from "./package";
import "./menus.css";

type Dialog =
    | { type: "menu"; index: number }
    | { type: "item"; index: number }
    | { type: "delete"; menu: number; item?: number };

function moved<T>(list: T[], from: number, to: number) {
    const next = list.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
}

function ItemPreview({ item }: { item: BlueprintItem }) {
    const { type, name, description, script, options } = item;
    const accent =
        item.accent_color && /^[a-f\d]{6}$/i.test(item.accent_color)
            ? "#" + item.accent_color
            : undefined;
    if (type === "separator")
        return (
            <span className="pe-menu-separator" style={{ color: accent }}>
                {name}
            </span>
        );
    return (
        <>
            <span className="pe-menu-label">
                <strong style={{ color: accent }}>{name}</strong>
                {description && <small>{description}</small>}
                {scripted(type) && (
                    <small className="pe-menu-path">
                        <SquareTerminal size={13} />{" "}
                        {script || "Missing script"}
                    </small>
                )}
            </span>
            <span className="pe-menu-kind">
                <span
                    aria-hidden="true"
                    style={{ color: accent }}
                    className={"pe-sample pe-sample-" + type}
                >
                    {type === "select" && (
                        <>
                            <span>{options?.choices?.[0]}</span>
                            <ChevronDown size={13} />
                        </>
                    )}
                    {type === "input_int" && "#"}
                    {type === "input_str" && "Aa"}
                    {type === "button" && "Run"}
                    {type === "badge" && "Aa"}
                </span>
                {kinds[type]}
            </span>
        </>
    );
}

export function MenuBuilder({
    model,
    files,
    installation,
    commit,
}: FilesProps & {
    model: Manifest;
    installation?: Manifest["installation"];
}) {
    const menus = model.menus ?? [];
    const apps = managedApplications(model);
    const [active, setActive] = useState(0);
    const [dialog, setDialog] = useState<Dialog>();
    const close = () => setDialog(undefined);
    const selected = menus[active];
    const editing = dialog?.type === "menu" ? menus[dialog.index] : undefined;
    const deleting = dialog?.type === "delete" ? menus[dialog.menu] : undefined;
    const removingItem =
        dialog?.type === "delete" && dialog.item !== undefined
            ? deleting?.items?.[dialog.item]
            : undefined;
    const deleteName = removingItem
        ? (removingItem.name ?? "separator")
        : deleting?.name;

    function save(next: BlueprintMenu[], entries = files) {
        const patch = { menus: next.length ? next : undefined };
        if (
            new Blob([writeManifest({ ...model, ...patch })]).size >
            byteLimits.blueprintManifest
        )
            throw new Error(
                `Blueprint.toml exceeds ${byteLimit(byteLimits.blueprintManifest)}. Shorten descriptions or remove unused items.`,
            );
        commit(entries, patch);
    }

    function updateItems(items: BlueprintItem[], entries = files) {
        const next = menus.slice();
        next[active] = { ...selected, items: items.length ? items : undefined };
        save(next, entries);
    }

    return (
        <div className="pe-section">
            <div className="pe-bar">
                <h2>Menus</h2>
                <Button
                    onClick={() =>
                        setDialog({ type: "menu", index: menus.length })
                    }
                >
                    <Plus /> New menu
                </Button>
            </div>
            {!menus.length ? (
                <div className="pe-menu-empty">
                    <SlidersHorizontal size={22} />
                    <strong>Add controls to your blueprint</strong>
                    <small>
                        Create a menu for the whole instance or a specific
                        application. Scripts stay in the package until you
                        import or install it.
                    </small>
                </div>
            ) : (
                <small>
                    Select an item to edit it. Previews never run scripts.
                </small>
            )}
            {menus.map((menu, index) => {
                const expanded = active === index;
                const items = menu.items ?? [];
                const application = menu.scope === "application";
                const target = apps.find(
                    (entry) =>
                        entry.key ===
                        (menu.application ??
                            (model.application ? "main" : undefined)),
                );
                const Icon = application ? AppWindow : Box;
                return (
                    <section
                        key={index}
                        className="pe-menu"
                        data-expanded={expanded}
                    >
                        <div className="pe-menu-header">
                            <button
                                type="button"
                                className="pe-menu-open"
                                aria-expanded={expanded}
                                onClick={() => setActive(expanded ? -1 : index)}
                            >
                                <ChevronDown
                                    className="pe-menu-chevron"
                                    size={16}
                                />
                                <span className="pe-menu-label">
                                    <strong>{menu.name}</strong>
                                    <small>
                                        <Icon size={14} />
                                        {application
                                            ? target
                                                ? target.name +
                                                  " · " +
                                                  target.key
                                                : "Missing app"
                                            : "Instance"}
                                        {" · "}
                                        {items.length}{" "}
                                        {items.length === 1 ? "item" : "items"}
                                    </small>
                                </span>
                            </button>
                            {expanded && (
                                <Button
                                    size="sm"
                                    className="secondary"
                                    onClick={() =>
                                        setDialog({
                                            type: "item",
                                            index: items.length,
                                        })
                                    }
                                >
                                    <Plus /> Add item
                                </Button>
                            )}
                            <MenuActions
                                name={menu.name}
                                menu
                                position={index}
                                total={menus.length}
                                edit={() => setDialog({ type: "menu", index })}
                                remove={() =>
                                    setDialog({ type: "delete", menu: index })
                                }
                                move={(to) => {
                                    save(moved(menus, index, to));
                                    if (active === index) setActive(to);
                                    else if (active === to) setActive(index);
                                }}
                            />
                        </div>
                        {expanded && (
                            <div className="pe-menu-body">
                                {menu.description && (
                                    <small>{menu.description}</small>
                                )}
                                {application && !target && (
                                    <small role="alert">
                                        Choose a managed application or change
                                        this menu to Instance.
                                    </small>
                                )}
                                {!items.length && (
                                    <small>
                                        No items yet. Add a control, a reading
                                        or a label.
                                    </small>
                                )}
                                {items.map((item, i) => {
                                    const name = item.name ?? kinds[item.type];
                                    const edit = () =>
                                        setDialog({ type: "item", index: i });
                                    return (
                                        <div className="pe-menu-item" key={i}>
                                            <button
                                                type="button"
                                                className="pe-menu-open"
                                                aria-label={"Edit " + name}
                                                onClick={edit}
                                            >
                                                <ItemPreview item={item} />
                                            </button>
                                            <MenuActions
                                                name={name}
                                                position={i}
                                                total={items.length}
                                                edit={edit}
                                                move={(to) =>
                                                    updateItems(
                                                        moved(items, i, to),
                                                    )
                                                }
                                                remove={() =>
                                                    setDialog({
                                                        type: "delete",
                                                        menu: index,
                                                        item: i,
                                                    })
                                                }
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                );
            })}
            <AnimatePresence>
                {dialog?.type === "menu" && (
                    <FormDialog
                        key="menu"
                        title={editing ? "Edit menu" : "New menu"}
                        icon={SlidersHorizontal}
                        action={editing ? "Save" : "Create menu"}
                        onClose={close}
                        submit={async (data) => {
                            const name = field(data, "name");
                            if (!name) throw new Error("Enter a menu name.");
                            const target = field(data, "scope");
                            const app = apps.find(
                                (entry) => "app:" + entry.key === target,
                            );
                            if (target !== "instance" && !app)
                                throw new Error("Choose an application first.");
                            const next = menus.slice();
                            next[dialog.index] = {
                                ...editing,
                                scope: app ? "application" : "instance",
                                application: model.application
                                    ? undefined
                                    : app?.key,
                                name,
                                description: optional(data, "description"),
                            };
                            save(next);
                            setActive(dialog.index);
                        }}
                    >
                        <Label>
                            Scope
                            <NativeSelect
                                name="scope"
                                defaultValue={
                                    editing?.scope === "application"
                                        ? "app:" +
                                          (editing.application ?? "main")
                                        : "instance"
                                }
                            >
                                <option value="instance">Instance</option>
                                {apps.map((app) => (
                                    <option
                                        key={app.key}
                                        value={"app:" + app.key}
                                    >
                                        {app.name} · {app.key}
                                    </option>
                                ))}
                            </NativeSelect>
                            <small>
                                {apps.length
                                    ? "Instance scripts start in /. Application scripts start in the app’s working directory."
                                    : "Add an app in Applications to create an application menu."}
                            </small>
                        </Label>
                        <Names entry={editing} />
                    </FormDialog>
                )}
                {dialog?.type === "item" && selected && (
                    <BlueprintItemEditor
                        key="item"
                        item={selected.items?.[dialog.index]}
                        model={model}
                        files={files}
                        installation={installation}
                        close={close}
                        save={(item, entries) => {
                            const items = selected.items?.slice() ?? [];
                            items[dialog.index] = item;
                            updateItems(items, entries);
                        }}
                    />
                )}
                {dialog?.type === "delete" && deleting && (
                    <Confirm
                        key="delete"
                        title={"Remove " + deleteName + "?"}
                        description={
                            removingItem
                                ? "This removes the item from the draft. Its script file, if any, stays in Files."
                                : "This removes the menu and all its items from the draft. Script files stay in Files."
                        }
                        action="Remove"
                        onClose={close}
                        onConfirm={() => {
                            if (dialog.item !== undefined) {
                                updateItems(
                                    (deleting.items ?? []).filter(
                                        (_, i) => i !== dialog.item,
                                    ),
                                );
                            } else {
                                save(menus.filter((_, i) => i !== dialog.menu));
                                if (active > dialog.menu) setActive(active - 1);
                                else if (active === dialog.menu)
                                    setActive(
                                        Math.min(active, menus.length - 2),
                                    );
                            }
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
