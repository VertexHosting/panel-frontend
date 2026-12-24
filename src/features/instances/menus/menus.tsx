"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import {
    Check,
    FileInput,
    Pencil,
    Plus,
    RefreshCw,
    SlidersHorizontal,
} from "lucide-react";
import { Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { InstancePanelProps } from "@/features/instances/instance";
import { Controls } from "./controls";
import { ImportMenus } from "./import";
import { ItemEditor, MenuEditor, Options } from "./menu-editor";
import { kinds, scripted, type Item, type Menu } from "./types";
import "./menus.css";

type App = { id: string; name: string };

export function Menus({ base, row, can }: InstancePanelProps) {
    const instance =
        can(Permission.InstancesMenusUse) ||
        can(Permission.InstancesMenusManage);
    const applications =
        can(Permission.InstancesAppMenusUse) ||
        can(Permission.InstancesAppMenusManage);
    const apps = useApiData<App[]>(
        applications ? base + "/menus/applications" : null,
    );
    const [chosen, choose] = useState("");
    const [importing, setImporting] = useState(false);
    const [imported, setImported] = useState<{
        target: string;
        version: number;
    }>();
    const app =
        apps.data?.find((entry) => entry.id === chosen) ??
        (instance ? undefined : apps.data?.[0]);
    const url = base + "/menus" + (app ? "?application_id=" + app.id : "");

    return (
        <>
            {apps.error && (
                <ErrorNotice message={apps.error} retry={apps.refresh} />
            )}
            {!instance && !app ? (
                apps.loading ? (
                    <Skeleton />
                ) : (
                    !apps.error && (
                        <section className="guest-card">
                            <h2>No applications yet</h2>
                            <p className="muted">
                                Application menus appear here once an app is
                                installed.
                            </p>
                            <Button
                                className="secondary justify-self-start"
                                onClick={apps.refresh}
                            >
                                <RefreshCw /> Refresh
                            </Button>
                        </section>
                    )
                )
            ) : (
                <Collection
                    key={url + ":" + (imported?.version ?? 0)}
                    imported={imported?.target === (app?.id ?? "")}
                    onImport={
                        can(Permission.InstancesMenusManage) ||
                        can(Permission.InstancesAppMenusManage)
                            ? () => setImporting(true)
                            : undefined
                    }
                    root={base + "/menus"}
                    list={url}
                    canEdit={can(
                        app
                            ? Permission.InstancesAppMenusManage
                            : Permission.InstancesMenusManage,
                    )}
                    canUse={can(
                        app
                            ? Permission.InstancesAppMenusUse
                            : Permission.InstancesMenusUse,
                    )}
                    canScript={can(Permission.InstancesExec)}
                    target={
                        <div className="guest-tools menu-target">
                            {apps.data &&
                            apps.data.length + Number(instance) > 1 ? (
                                <NativeSelect
                                    aria-label="Menu target"
                                    value={app?.id ?? ""}
                                    onChange={(event) => {
                                        setImported(undefined);
                                        choose(event.target.value);
                                    }}
                                >
                                    {instance && (
                                        <option value="">
                                            Instance · {row.name}
                                        </option>
                                    )}
                                    {apps.data.map((entry) => (
                                        <option value={entry.id} key={entry.id}>
                                            Application · {entry.name}
                                        </option>
                                    ))}
                                </NativeSelect>
                            ) : (
                                <strong>
                                    {app
                                        ? "Application · " + app.name
                                        : "Instance · " + row.name}
                                </strong>
                            )}
                        </div>
                    }
                />
            )}
            <AnimatePresence>
                {importing && (
                    <ImportMenus
                        base={base}
                        can={can}
                        onClose={() => setImporting(false)}
                        refresh={(target) => {
                            choose(target);
                            setImported((previous) => ({
                                target,
                                version: (previous?.version ?? 0) + 1,
                            }));
                            void apps.refresh();
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

type Props = {
    onImport?: () => void;
    imported: boolean;
    root: string;
    list: string;
    canEdit: boolean;
    canUse: boolean;
    canScript: boolean;
    target: React.ReactNode;
};

function Collection({
    root,
    list,
    canEdit,
    canUse,
    canScript,
    target,
    onImport,
    imported,
}: Props) {
    const menus = useApiData<Menu[]>(list);
    const [selected, select] = useState("");
    const [editing, edit] = useState(imported || !canUse);
    const [adding, add] = useState(false);
    const active =
        menus.data?.find((m) => m.id === selected) ?? menus.data?.[0];
    const manage = editing && canEdit;
    return (
        <div data-vp="instance-menus" className="guest-stack">
            <header className="guest-bar">
                {target}
                {(canEdit || onImport) && (
                    <div className="guest-tools">
                        {onImport && (
                            <Button className="secondary" onClick={onImport}>
                                <FileInput /> Import menus
                            </Button>
                        )}
                        {canEdit && active && canUse && (
                            <Button
                                className="secondary"
                                onClick={() => edit(!editing)}
                            >
                                {editing ? <Check /> : <Pencil />}{" "}
                                {editing ? "Done" : "Edit"}
                            </Button>
                        )}
                        {canEdit && (manage || !active) && (
                            <Button onClick={() => add(true)}>
                                <Plus /> New menu
                            </Button>
                        )}
                    </div>
                )}
            </header>
            {menus.error ? (
                <ErrorNotice message={menus.error} retry={menus.refresh} />
            ) : menus.loading ? (
                <Skeleton />
            ) : !active ? (
                <section className="guest-card">
                    <h2>No menus yet</h2>
                    <p className="muted">
                        {canEdit
                            ? "Create a menu to group settings, actions and live readings."
                            : "There are no controls for this selection."}
                    </p>
                </section>
            ) : (
                <div className="instance-menu-layout">
                    {menus.data && menus.data.length > 1 && (
                        <nav
                            aria-label="Custom menus"
                            className="instance-menu-list"
                        >
                            {menus.data.map((menu) => (
                                <button
                                    key={menu.id}
                                    aria-current={
                                        active.id === menu.id
                                            ? "true"
                                            : undefined
                                    }
                                    onClick={() => select(menu.id)}
                                >
                                    <SlidersHorizontal size={15} />{" "}
                                    <span>{menu.name}</span>
                                </button>
                            ))}
                        </nav>
                    )}
                    <MenuView
                        key={active.id}
                        path={root + "/" + active.id}
                        menu={active}
                        total={menus.data?.length ?? 0}
                        manage={manage}
                        canScript={canScript}
                        canUse={canUse}
                        refresh={menus.refresh}
                    />
                </div>
            )}
            <AnimatePresence>
                {adding && (
                    <MenuEditor
                        path={list}
                        close={() => add(false)}
                        saved={async (id) => {
                            await menus.refresh();
                            select(id);
                            edit(true);
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}

function MenuView({
    path,
    menu,
    total,
    manage,
    canScript,
    canUse,
    refresh,
}: {
    path: string;
    menu: Menu;
    total: number;
    manage: boolean;
    canScript: boolean;
    canUse: boolean;
    refresh: () => Promise<void>;
}) {
    const details = useApiData<Menu & { items: Item[] }>(path);
    const [editMenu, setEditMenu] = useState(false);
    const [editItem, setEditItem] = useState<Item | "new" | null>(null);
    const [revision, setRevision] = useState(0);
    const items = details.data?.items ?? [];
    return (
        <section className="guest-card instance-menu-view">
            <div className="guest-bar">
                <div>
                    <h2>{menu.name}</h2>
                    {menu.description && <small>{menu.description}</small>}
                </div>
                {manage ? (
                    <div className="guest-tools">
                        <Button
                            className="secondary"
                            onClick={() => setEditItem("new")}
                        >
                            <Plus /> Add item
                        </Button>
                        <Options
                            path={path}
                            name={menu.name}
                            position={menu.position}
                            total={total}
                            edit={() => setEditMenu(true)}
                            refresh={refresh}
                            menu
                        />
                    </div>
                ) : (
                    canUse &&
                    items.some(
                        (i) => scripted(i.type) && i.type !== "button",
                    ) && (
                        <Button
                            aria-label="Refresh values"
                            title="Refresh values"
                            className="icon-button"
                            onClick={async () => {
                                await details.refresh();
                                setRevision((v) => v + 1);
                            }}
                        >
                            <RefreshCw
                                className={details.refreshing ? "spin" : ""}
                            />
                        </Button>
                    )
                )}
            </div>
            {details.error ? (
                <ErrorNotice message={details.error} retry={details.refresh} />
            ) : details.loading ? (
                <Skeleton />
            ) : !items.length ? (
                <p className="muted">This menu is empty.</p>
            ) : manage ? (
                <div>
                    {items.map((item) => (
                        <div key={item.id} className="menu-line">
                            <div>
                                <strong>{item.name ?? kinds[item.type]}</strong>
                                <small>
                                    {kinds[item.type]}
                                    {item.destructive
                                        ? " · Destructive"
                                        : item.confirm
                                          ? " · Confirmation required"
                                          : ""}
                                </small>
                            </div>
                            <Options
                                path={path + "/items/" + item.id}
                                name={item.name ?? kinds[item.type]}
                                position={item.position}
                                total={items.length}
                                refresh={details.refresh}
                                edit={
                                    canScript || !scripted(item.type)
                                        ? () => setEditItem(item)
                                        : undefined
                                }
                            />
                        </div>
                    ))}
                </div>
            ) : (
                canUse && <Controls key={revision} path={path} items={items} />
            )}
            <AnimatePresence>
                {manage && editMenu && (
                    <MenuEditor
                        key="menu"
                        path={path}
                        menu={menu}
                        close={() => setEditMenu(false)}
                        saved={refresh}
                    />
                )}
                {manage && editItem && (
                    <ItemEditor
                        key="item"
                        path={path + "/items"}
                        canScript={canScript}
                        item={editItem === "new" ? undefined : editItem}
                        close={() => setEditItem(null)}
                        saved={details.refresh}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
