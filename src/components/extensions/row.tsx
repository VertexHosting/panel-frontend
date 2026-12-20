import { useRouter } from "nextjs-toploader/app";
import { useState } from "react";
import {
    ChevronRight,
    Download,
    Ellipsis,
    FileCode2,
    FilePenLine,
    KeyRound,
    PanelsTopLeft,
    Puzzle,
    RefreshCw,
    Trash2,
    Users,
} from "lucide-react";
import { toast } from "sonner";
import { downloadPackage } from "@/lib/api";
import {
    audience,
    type Installation,
    type Permissions,
} from "@/lib/extension-admin";
import { bytes } from "@/lib/node-telemetry";
import { download } from "../package-editor/package";
import { Button } from "../ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Switch } from "../ui/switch";
import type { Action } from "./dialogs";

type Show = (action: Action) => void;

function PackageMenu({
    item,
    permissions,
    show,
}: {
    item: Installation;
    permissions: Permissions;
    show: Show;
}) {
    const router = useRouter();
    const [downloading, setDownloading] = useState(false);
    if (!permissions.install && !permissions.remove) return null;
    const { name, id, version } = item.manifest;
    async function saveCopy() {
        setDownloading(true);
        try {
            download(
                await downloadPackage(`/extensions/${item.id}/download`),
                `${id}-${version}.vpx`,
            );
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setDownloading(false);
        }
    }
    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <Button
                    className="icon-button"
                    aria-label={"Actions for " + name}
                    disabled={downloading}
                >
                    <Ellipsis />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                className="menu-content"
                align="end"
                sideOffset={5}
            >
                {permissions.install && (
                    <DropdownMenuItem
                        className="menu-item"
                        onSelect={() =>
                            router.push("/admin/extensions/editor/" + item.id)
                        }
                    >
                        <FilePenLine /> Edit package
                    </DropdownMenuItem>
                )}
                {permissions.install && (
                    <DropdownMenuItem className="menu-item" onSelect={saveCopy}>
                        <Download /> Download package
                    </DropdownMenuItem>
                )}
                {permissions.install &&
                    (!item.enabled || permissions.manage) && (
                        <DropdownMenuItem
                            className="menu-item"
                            onSelect={() => show({ kind: "replace", item })}
                        >
                            <RefreshCw /> Replace package
                        </DropdownMenuItem>
                    )}
                {permissions.remove && (
                    <DropdownMenuItem
                        className="menu-item destructive"
                        onSelect={() => show({ kind: "uninstall", item })}
                    >
                        <Trash2 /> Uninstall
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

const placements = {
    "workspace.navigation": "Workspace sidebar",
    "instance.actions": "Instance actions",
    "instance.overview": "Instance overview",
};

function PackageContents({ item }: { item: Installation }) {
    const { id, pages, slots } = item.manifest;
    return (
        <details className="vpx-contents">
            <summary>
                <FileCode2 size={16} /> Package contents{" "}
                <span className="muted">{bytes(item.size_bytes)}</span>
                <ChevronRight size={15} />
            </summary>
            <dl>
                <div>
                    <dt>Identifier</dt>
                    <dd>
                        <code>{id}</code>
                    </dd>
                </div>
                {pages.map((page) => (
                    <div key={page.id}>
                        <dt>Page</dt>
                        <dd>
                            {page.title} <code>{page.entry}</code>
                        </dd>
                    </div>
                ))}
                {slots.map((slot, index) => (
                    <div key={index}>
                        <dt>{placements[slot.slot]}</dt>
                        <dd>
                            {"page" in slot
                                ? slot.label +
                                  " → " +
                                  pages.find((page) => page.id === slot.page)
                                      ?.title
                                : slot.title}
                        </dd>
                    </div>
                ))}
                <div>
                    <dt>SHA-256</dt>
                    <dd>
                        <code>{item.sha256}</code>
                    </dd>
                </div>
            </dl>
        </details>
    );
}

export function ExtensionRow({
    item,
    permissions,
    open,
    toggle,
    hostReady,
    show,
}: {
    item: Installation;
    permissions: Permissions;
    open: boolean;
    toggle: () => void;
    hostReady: boolean;
    show: Show;
}) {
    const { name, version, pages, slots } = item.manifest;
    const missingSecret = !!item.api_url && !item.has_secret;
    const missingUsers = !item.all_users && !item.user_ids.length;
    const blocked = !item.enabled && (!hostReady || missingSecret);
    const reason = !hostReady
        ? "Set up extension hosting first."
        : "Issue a backend secret first.";
    return (
        <article className="vpx-row">
            <div className="vpx-bar">
                <Button
                    variant="ghost"
                    className="vpx-summary"
                    aria-expanded={open}
                    aria-controls={open ? "details-" + item.id : undefined}
                    onClick={toggle}
                >
                    <span className="vpx-icon">
                        <Puzzle size={21} />
                    </span>
                    <span className="vpx-identity">
                        <strong>
                            {name} <span>{version}</span>
                        </strong>
                        <small>
                            {pages.length}{" "}
                            {pages.length === 1 ? "page" : "pages"} ·{" "}
                            {slots.length}{" "}
                            {slots.length === 1 ? "placement" : "placements"} ·{" "}
                            {audience(item)}
                            {missingSecret && " · Needs a backend secret"}
                        </small>
                    </span>
                    <ChevronRight size={15} className="vpx-chevron" />
                </Button>
                <div className="vpx-controls">
                    <span className="muted" data-enabled={item.enabled}>
                        {item.enabled ? "Enabled" : "Disabled"}
                    </span>
                    {permissions.manage && (
                        <Switch
                            aria-label={"Enable " + name}
                            checked={item.enabled}
                            disabled={blocked}
                            title={blocked ? reason : undefined}
                            onCheckedChange={(enable) =>
                                show({
                                    kind:
                                        enable && missingUsers
                                            ? "access-enable"
                                            : "toggle",
                                    item,
                                })
                            }
                        />
                    )}
                    <PackageMenu
                        item={item}
                        permissions={permissions}
                        show={show}
                    />
                </div>
            </div>
            {open && (
                <div className="vpx-details" id={"details-" + item.id}>
                    <div className="vpx-setting">
                        <Users size={16} />
                        <div>
                            <strong>Access</strong>
                            <small>{audience(item)}</small>
                        </div>
                        <Button
                            className="secondary"
                            onClick={() => show({ kind: "access", item })}
                        >
                            {permissions.manage ? "Edit access" : "View access"}
                        </Button>
                    </div>
                    <div className="vpx-setting">
                        <PanelsTopLeft size={16} />
                        <div>
                            <strong>Backend</strong>
                            <small>{item.api_url ?? "Static pages only"}</small>
                        </div>
                        {permissions.manage && (
                            <Button
                                className="secondary"
                                onClick={() => show({ kind: "backend", item })}
                            >
                                {item.api_url
                                    ? "Edit backend"
                                    : "Connect backend"}
                            </Button>
                        )}
                    </div>
                    {item.api_url && (
                        <div className="vpx-setting">
                            <KeyRound size={16} />
                            <div>
                                <strong>Backend secret</strong>
                                <small>
                                    {item.has_secret
                                        ? "Configured"
                                        : permissions.secrets
                                          ? "Issue a secret before enabling this extension."
                                          : "Ask an admin with the extensions.secrets permission to issue one."}
                                </small>
                            </div>
                            {permissions.secrets && (
                                <Button
                                    className="secondary"
                                    onClick={() =>
                                        show({ kind: "rotate", item })
                                    }
                                >
                                    {item.has_secret
                                        ? "Rotate secret"
                                        : "Issue secret"}
                                </Button>
                            )}
                        </div>
                    )}
                    <PackageContents item={item} />
                </div>
            )}
        </article>
    );
}
