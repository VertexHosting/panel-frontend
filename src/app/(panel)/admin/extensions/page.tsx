"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "motion/react";
import { FilePenLine, Puzzle, RefreshCw, Server, Upload } from "lucide-react";
import { useApiData } from "@/lib/use-api-data";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import {
    extensionPermissions,
    type Hosting,
    type Installation,
} from "@/features/extensions/management";
import { useExtensions } from "@/features/extensions/registry";
import { ExtensionRow } from "@/features/extensions/extension-row";
import {
    ExtensionDialog,
    SaveSecret,
    type Action,
} from "@/features/extensions/extension-dialogs";
import "@/features/instances/instances.css";
import "@/features/extensions/manager.css";

export default function ExtensionsPage() {
    const { access } = useAuth();
    const permissions = extensionPermissions(access);
    const list = useApiData<Installation[]>("/extensions");
    const host = useApiData<Hosting>("/extensions/host");
    const registry = useExtensions();
    const [expanded, setExpanded] = useState<string>();
    const [action, setAction] = useState<Action>();
    const [secret, setSecret] = useState<string>();

    function refresh() {
        void list.refresh();
        void host.refresh();
        void registry.refresh();
    }

    function changed(id?: string) {
        setExpanded(id);
        refresh();
    }

    const hostReady = !!host.data?.origin && !host.error;
    const items = list.data;
    return (
        <>
            <PageHeader
                title="Extensions"
                description="Build pages, shortcuts and instance cards or install a .vpx package."
                actions={
                    <>
                        <Button
                            className="icon-button"
                            aria-label="Refresh extensions"
                            title="Refresh extensions"
                            disabled={list.loading || list.refreshing}
                            onClick={refresh}
                        >
                            <RefreshCw
                                className={list.refreshing ? "spin" : ""}
                                size={16}
                            />
                        </Button>
                        {permissions.install && (
                            <Button className="secondary" asChild>
                                <Link href="/admin/extensions/editor">
                                    <FilePenLine /> Build extension
                                </Link>
                            </Button>
                        )}
                        {permissions.install && (
                            <Button
                                onClick={() => setAction({ kind: "install" })}
                            >
                                <Upload size={16} />
                                Install extension
                            </Button>
                        )}
                    </>
                }
            />
            <div className="vpx-manager" data-vp="extension-manager">
                {registry.preview && (
                    <p className="muted">
                        Local preview is on. Run <code>npm run dev</code> to see
                        installed extensions in the workspace.
                    </p>
                )}
                {host.error ? (
                    <ErrorNotice message={host.error} retry={host.refresh} />
                ) : (
                    host.data && (
                        <div className="vpx-setting vpx-setup surface-panel">
                            <Server size={18} />
                            <div>
                                <strong>Extension hosting</strong>
                                <small>
                                    {host.data.origin ??
                                        (items?.some((item) => item.enabled)
                                            ? "Hosting is paused. Set an origin to resume enabled extensions."
                                            : "Set a separate origin to make installed extensions available.")}
                                </small>
                            </div>
                            {permissions.host && (
                                <Button
                                    className="secondary"
                                    onClick={() => {
                                        if (host.data)
                                            setAction({
                                                kind: "hosting",
                                                host: host.data,
                                            });
                                    }}
                                >
                                    {host.data.origin
                                        ? "Edit origin"
                                        : "Set up hosting"}
                                </Button>
                            )}
                        </div>
                    )
                )}
                {list.error && (
                    <ErrorNotice message={list.error} retry={refresh} />
                )}
                {list.loading && <Skeleton />}
                {items && !list.error && (
                    <section
                        className="surface-panel"
                        aria-label="Installed extensions"
                    >
                        {items.length ? (
                            <>
                                <div className="section-heading">
                                    <h2>Installed</h2>
                                    <span className="muted">
                                        {
                                            items.filter((item) => item.enabled)
                                                .length
                                        }{" "}
                                        of {items.length} enabled
                                    </span>
                                </div>
                                {items.map((item) => (
                                    <ExtensionRow
                                        key={item.id}
                                        item={item}
                                        permissions={permissions}
                                        open={expanded === item.id}
                                        toggle={() =>
                                            setExpanded(
                                                expanded === item.id
                                                    ? undefined
                                                    : item.id,
                                            )
                                        }
                                        hostReady={hostReady}
                                        show={setAction}
                                    />
                                ))}
                            </>
                        ) : (
                            <div className="empty-state vpx-empty">
                                <span className="vpx-icon">
                                    <Puzzle size={24} />
                                </span>
                                <h2>No extensions installed</h2>
                                <p className="muted">
                                    {permissions.install
                                        ? "Install a trusted .vpx package, review where it appears, then choose who can use it."
                                        : "Installed packages will appear here."}
                                </p>
                            </div>
                        )}
                    </section>
                )}
            </div>
            <AnimatePresence mode="wait">
                {action ? (
                    <ExtensionDialog
                        key={action.kind}
                        action={action}
                        permissions={permissions}
                        changed={changed}
                        reveal={setSecret}
                        close={() => setAction(undefined)}
                    />
                ) : secret ? (
                    <SaveSecret
                        key="secret"
                        secret={secret}
                        close={() => setSecret(undefined)}
                    />
                ) : null}
            </AnimatePresence>
        </>
    );
}
