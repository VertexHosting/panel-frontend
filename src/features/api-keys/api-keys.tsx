"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { formatDate } from "@/lib/format-date";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Empty, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import type { PermissionDetails } from "@/components/permission-list";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/session";
import { CreateKey } from "./create-key";
import { flag } from "./key-permissions";
import "./api-keys.css";

type ApiKey = {
    id: string;
    name: string;
    prefix: string;
    creator?: string;
    created_at: string;
    permissions: string;
    instance_permissions: string;
    last_used_at: string | null;
    expires_at: string;
};
type KeyList = { keys: ApiKey[]; catalog: PermissionDetails[] };

export function ApiKeys({ panel = false }: { panel?: boolean }) {
    const { access } = useAuth();
    const path = panel ? "/api-keys" : "/me/api-keys";
    const canView =
        !panel ||
        (hasPermission(access, Permission.AdminAccess) &&
            hasPermission(access, Permission.PanelApiKeysView));
    const canCreate = hasPermission(
        access,
        panel ? Permission.PanelApiKeysCreate : Permission.ApiKeysCreate,
    );
    const canRevoke =
        !panel || hasPermission(access, Permission.PanelApiKeysRevoke);
    const { data, error, refresh, loading } = useApiData<KeyList>(
        canView ? path : null,
    );
    const [creating, setCreating] = useState(false);
    const [target, setTarget] = useState<ApiKey | null>(null);
    if (!canView)
        return (
            <ErrorNotice message="You don’t have permission to view panel keys." />
        );
    if (!panel && !canCreate && !data?.keys.length && !error) return null;
    const atLimit = (data?.keys.length ?? 0) >= (panel ? 100 : 20);
    const createButton = canCreate ? (
        <Button
            className={panel ? undefined : "secondary"}
            disabled={!data || atLimit}
            onClick={() => setCreating(true)}
        >
            <Plus size={16} />
            {atLimit
                ? "Key limit reached"
                : panel
                  ? "Create panel key"
                  : "Create key"}
        </Button>
    ) : null;
    return (
        <section className={panel ? "panel-keys" : "account-group"}>
            {panel ? (
                <PageHeader
                    title="API keys"
                    description="Connect services to this panel. These keys work independently of the accounts that created them."
                    actions={createButton}
                />
            ) : (
                <h2>API keys</h2>
            )}
            {panel && loading && <Skeleton />}
            {panel && data && !data.keys.length && !error && (
                <Empty
                    showIcon={false}
                    title="No active panel keys"
                    description="Use a separate key for each integration so you can revoke its access independently."
                />
            )}
            {((canCreate && !panel) || !!data?.keys.length) && (
                <div className="settings-group">
                    {!panel && canCreate && (
                        <div className="session-row">
                            <KeyRound size={20} />
                            <div className="session-info">
                                <strong>Personal API keys</strong>
                                <p className="muted">
                                    Keys follow your permissions and stay active
                                    when you sign out.
                                </p>
                            </div>
                            {createButton}
                        </div>
                    )}
                    {data?.keys.map((key) => (
                        <div className="session-row" key={key.id}>
                            <div className="session-info">
                                <strong>{key.name}</strong>{" "}
                                <code className="muted">{key.prefix}…</code>
                                {panel && (
                                    <p className="muted">
                                        Created {formatDate(key.created_at)}
                                        {key.creator && " by " + key.creator}
                                    </p>
                                )}
                                <p className="muted">
                                    {key.last_used_at
                                        ? "Last used " +
                                          formatDate(key.last_used_at)
                                        : "Never used"}{" "}
                                    · Expires {formatDate(key.expires_at)}
                                </p>
                                <details className="api-key-grants">
                                    <summary>
                                        Permissions{panel && " and key ID"}
                                    </summary>
                                    {panel && (
                                        <p>
                                            Key ID · <code>{key.id}</code>
                                        </p>
                                    )}
                                    <KeyGrants
                                        label="Panel"
                                        permissions={key.permissions}
                                        catalog={data.catalog}
                                    />
                                    <KeyGrants
                                        label="Own and shared"
                                        permissions={key.instance_permissions}
                                        catalog={data.catalog}
                                    />
                                </details>
                            </div>
                            {canRevoke && (
                                <Button
                                    className="secondary"
                                    onClick={() => setTarget(key)}
                                >
                                    Revoke
                                </Button>
                            )}
                        </div>
                    ))}
                </div>
            )}
            {error && <ErrorNotice message={error} retry={refresh} />}
            <AnimatePresence propagate>
                {creating && data && canCreate && (
                    <CreateKey
                        path={path}
                        key="create"
                        panel={panel}
                        catalog={data.catalog}
                        refresh={refresh}
                        close={() => setCreating(false)}
                    />
                )}
                {target && canRevoke && (
                    <Confirm
                        key={target.id}
                        title={panel ? "Revoke panel key?" : "Revoke API key?"}
                        action="Revoke key"
                        description={`Anything using “${target.name}” will immediately lose access. This can’t be undone.`}
                        onClose={() => setTarget(null)}
                        onConfirm={async () => {
                            await api(path + "/" + target.id, "DELETE");
                            setTarget(null);
                            toast.success("API key revoked");
                            await refresh();
                        }}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}

function KeyGrants({
    label,
    permissions,
    catalog,
}: {
    label: string;
    permissions: string;
    catalog: PermissionDetails[];
}) {
    const mask = BigInt(permissions);
    const names = [];
    for (const permission of catalog) {
        if ((mask & flag(permission.bit)) !== 0n) names.push(permission.name);
    }
    if (!names.length) return null;
    return (
        <p>
            <strong>{label}</strong> · {names.join(", ")}
        </p>
    );
}
