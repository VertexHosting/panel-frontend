"use client";
import { useState, type FormEvent } from "react";
import { AnimatePresence } from "motion/react";
import { Copy, KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { allowed, useAuth, ADMIN_ACCESS } from "@/lib/auth";
import { date, useData } from "@/lib/data";
import {
    Confirm,
    Dialog,
    ErrorNotice,
    PageHeader,
    Empty,
    Skeleton,
} from "./common";
import { PermissionList, type Permission } from "./permission-list";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { NativeSelect } from "./ui/native-select";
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
type KeyList = { keys: ApiKey[]; catalog: Permission[] };
const keyPath = (panel: boolean) => (panel ? "/api-keys" : "/me/api-keys");
const flag = (bit: number) => 1n << BigInt(bit);

// Start with plain instance creation. Reinstall, guest exec and account
// management are powerful enough to require explicit selection.
const placement = [
    "admin.access",
    "locations.view",
    "vnodes.view",
    "vnodes.report",
    "instances.view",
    "instances.create",
];

function CreateKey({
    panel,
    catalog,
    close,
    refresh,
}: {
    panel: boolean;
    catalog: Permission[];
    close: () => void;
    refresh: () => Promise<void>;
}) {
    const { access } = useAuth();
    const [mask, setMask] = useState(panel ? flag(ADMIN_ACCESS) : 0n);
    const [own, setOwn] = useState(0n);
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [token, setToken] = useState("");
    const [review, setReview] = useState(false);
    const isAdmin = allowed(access, ADMIN_ACCESS);
    const available = catalog.filter(
        ({ bit, instance_scoped, name }) =>
            (!panel &&
                instance_scoped &&
                (BigInt(access.effective_instance_permissions) & flag(bit)) !==
                    0n) ||
            (allowed(access, bit) &&
                (isAdmin ||
                    name === "profile.view" ||
                    name === "permissions.view_catalog")),
    );
    const selected = available.filter(
        ({ bit }) => ((mask | own) & flag(bit)) !== 0n,
    );
    const placementBits = available.filter(
        ({ name, bit }) => placement.includes(name) && allowed(access, bit),
    );
    const showPlacement = placementBits.length === placement.length;
    const ownView =
        !panel &&
        available.find(
            ({ name, bit }) =>
                name === "instances.view" &&
                (BigInt(access.effective_instance_permissions) & flag(bit)) !==
                    0n,
        );
    const needsAdmin =
        (panel ||
            selected.some(
                ({ bit, name }) =>
                    (mask & flag(bit)) !== 0n &&
                    !["profile.view", "permissions.view_catalog"].includes(
                        name,
                    ),
            )) &&
        !(mask & flag(ADMIN_ACCESS));
    const hasAction = selected.some(({ bit }) => bit !== ADMIN_ACCESS);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || !hasAction || needsAdmin) return;
        if (!review) {
            setReview(true);
            return;
        }
        const fields = new FormData(event.currentTarget);
        setError("");
        setBusy(true);
        try {
            const result = await api<{ token: string }>(
                keyPath(panel),
                "POST",
                {
                    name: fields.get("name"),
                    current_password: fields.get("password"),
                    expires_in_days: Number(fields.get("days")),
                    permissions: mask.toString(),
                    instance_permissions: own.toString(),
                },
            );
            setToken(result.token);
            void refresh();
        } catch (reason) {
            setError(
                reason instanceof Error
                    ? reason.message
                    : "Couldn’t create the key.",
            );
            void refresh();
        } finally {
            setBusy(false);
        }
    }

    if (token)
        return (
            <Dialog title="Save your API key" onClose={close}>
                <p className="muted">
                    Copy this key now. You won’t be able to see it again.
                </p>
                <code className="api-key-token" dir="ltr">
                    {token}
                </code>
                <p className="muted">
                    Send it as a Bearer token in the Authorization header. Keep
                    it on your server.
                </p>
                <div className="dialog-actions">
                    <Button className="secondary" onClick={close}>
                        Done
                    </Button>
                    <Button
                        onClick={async () => {
                            try {
                                await navigator.clipboard.writeText(token);
                                toast.success("API key copied");
                            } catch {
                                toast.error(
                                    "Select and copy the key manually.",
                                );
                            }
                        }}
                    >
                        <Copy size={16} />
                        Copy key
                    </Button>
                </div>
            </Dialog>
        );
    return (
        <Dialog
            title={
                review
                    ? panel
                        ? "Review panel key"
                        : "Review API key"
                    : panel
                      ? "Create panel key"
                      : "Create API key"
            }
            icon={KeyRound}
            onClose={() => {
                if (!busy) close();
            }}
        >
            <form className="api-key-form" onSubmit={submit}>
                <div className="api-key-body">
                    <div className="api-key-fields">
                        <Label>
                            Name
                            <Input
                                required
                                maxLength={64}
                                name="name"
                                autoComplete="off"
                                placeholder="Provisioning service"
                            />
                        </Label>
                        <Label>
                            Expires in
                            <NativeSelect name="days" defaultValue="90">
                                {[1, 7, 30, 90, 180, 365].map((days) => (
                                    <option key={days} value={days}>
                                        {days} {days === 1 ? "day" : "days"}
                                    </option>
                                ))}
                            </NativeSelect>
                        </Label>
                    </div>
                    {!review && (
                        <>
                            {(ownView || showPlacement) && (
                                <div className="api-key-tools">
                                    {ownView && (
                                        <Button
                                            className="secondary"
                                            type="button"
                                            onClick={() => {
                                                setMask(0n);
                                                setOwn(flag(ownView.bit));
                                                setSearch("");
                                            }}
                                        >
                                            View my instances
                                        </Button>
                                    )}
                                    {showPlacement && (
                                        <Button
                                            className="secondary"
                                            type="button"
                                            onClick={() => {
                                                setMask(
                                                    placementBits.reduce(
                                                        (bits, p) =>
                                                            bits | flag(p.bit),
                                                        0n,
                                                    ),
                                                );
                                                setOwn(0n);
                                                setSearch("");
                                            }}
                                        >
                                            Basic provisioning
                                        </Button>
                                    )}
                                </div>
                            )}
                            <Input
                                type="search"
                                aria-label="Search permissions"
                                placeholder="Search permissions…"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                            />
                        </>
                    )}
                    {review && (
                        <Label>
                            Current password
                            <Input
                                autoFocus
                                type="password"
                                autoComplete="current-password"
                                name="password"
                                placeholder="Confirm your password"
                                required
                            />
                        </Label>
                    )}
                    {needsAdmin && (
                        <p className="muted">
                            Include Admin access for panel-wide permissions.
                        </p>
                    )}
                    {review && (
                        <p className="muted">
                            {panel
                                ? "This key keeps its permissions even if you lose access or leave the panel. Instance permissions apply to all instances."
                                : "These are the permissions you selected. Your role and workspace permissions still apply."}
                        </p>
                    )}
                    {panel && !review && !needsAdmin && (
                        <small className="muted">
                            Admin access is preselected. Choose the actions this
                            integration can perform across the panel.
                        </small>
                    )}
                    <div className="api-key-scopes">
                        <PermissionList
                            key={review ? "review" : "all"}
                            catalog={review ? selected : available}
                            panelOnly={panel}
                            panelInstances={isAdmin}
                            search={review ? "" : search}
                            everyone={false}
                            editable={!review}
                            mask={mask}
                            instanceMask={own}
                            setMask={setMask}
                            setInstanceMask={setOwn}
                        />
                    </div>
                </div>
                {error && <ErrorNotice message={error} />}
                <div className="dialog-actions">
                    <Button
                        type="button"
                        className="secondary"
                        disabled={busy}
                        onClick={() => {
                            if (review) {
                                setReview(false);
                                setError("");
                            } else close();
                        }}
                    >
                        {review ? "Back" : "Cancel"}
                    </Button>
                    <Button
                        type="submit"
                        disabled={busy || needsAdmin || !hasAction}
                    >
                        {busy
                            ? "Creating…"
                            : review
                              ? "Create key"
                              : "Review selected"}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}

export function ApiKeys({ panel = false }: { panel?: boolean }) {
    const { access } = useAuth();
    const path = keyPath(panel);
    const canView =
        !panel || (allowed(access, ADMIN_ACCESS) && allowed(access, 186));
    const canCreate = allowed(access, panel ? 187 : 185);
    const canRevoke = !panel || allowed(access, 188);
    const { data, error, refresh, loading } = useData<KeyList>(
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
                                        Created {date(key.created_at)}
                                        {key.creator && " by " + key.creator}
                                    </p>
                                )}
                                <p className="muted">
                                    {key.last_used_at
                                        ? "Last used " + date(key.last_used_at)
                                        : "Never used"}{" "}
                                    · Expires {date(key.expires_at)}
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
                                    {(
                                        [
                                            ["Panel", key.permissions],
                                            [
                                                "Own and shared",
                                                key.instance_permissions,
                                            ],
                                        ] as const
                                    ).map(([label, mask]) => {
                                        const grants = data.catalog.filter(
                                            (p) =>
                                                (BigInt(mask) & flag(p.bit)) !==
                                                0n,
                                        );
                                        return grants.length ? (
                                            <p key={label}>
                                                <strong>{label}</strong> ·{" "}
                                                {grants
                                                    .map((p) => p.name)
                                                    .join(", ")}
                                            </p>
                                        ) : null;
                                    })}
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
