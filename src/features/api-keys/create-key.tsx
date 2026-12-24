import { useState, type FormEvent } from "react";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Permission } from "@/lib/permissions";
import { Dialog } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import {
    PermissionList,
    type PermissionDetails,
} from "@/components/permission-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuth } from "@/features/auth/session";
import { flag, keyPermissions } from "./key-permissions";

type Props = {
    panel: boolean;
    path: string;
    catalog: PermissionDetails[];
    close: () => void;
    refresh: () => Promise<void>;
};

export function CreateKey({ panel, path, catalog, close, refresh }: Props) {
    const { access } = useAuth();
    const [panelMask, setPanelMask] = useState(
        panel ? flag(Permission.AdminAccess) : 0n,
    );
    const [instanceMask, setInstanceMask] = useState(0n);
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [token, setToken] = useState("");
    const [review, setReview] = useState(false);
    const {
        available,
        selected,
        isAdmin,
        hasAction,
        needsAdmin,
        viewOwnInstances,
        provisioning,
    } = keyPermissions(catalog, access, panel, panelMask, instanceMask);

    function applyPreset(panelBits: bigint, instanceBits: bigint) {
        setPanelMask(panelBits);
        setInstanceMask(instanceBits);
        setSearch("");
    }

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
            const result = await api<{ token: string }>(path, "POST", {
                name: fields.get("name"),
                current_password: fields.get("password"),
                expires_in_days: Number(fields.get("days")),
                permissions: panelMask.toString(),
                instance_permissions: instanceMask.toString(),
            });
            setToken(result.token);
        } catch (reason) {
            setError(
                reason instanceof Error
                    ? reason.message
                    : "Couldn’t create the key.",
            );
        } finally {
            void refresh();
            setBusy(false);
        }
    }

    if (token) return <NewKeySecret token={token} close={close} />;
    const title =
        (review ? "Review" : "Create") + (panel ? " panel key" : " API key");

    return (
        <Dialog
            title={title}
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
                            {(viewOwnInstances !== 0n ||
                                provisioning !== 0n) && (
                                <div className="api-key-tools">
                                    {viewOwnInstances !== 0n && (
                                        <Button
                                            className="secondary"
                                            type="button"
                                            onClick={() =>
                                                applyPreset(
                                                    0n,
                                                    viewOwnInstances,
                                                )
                                            }
                                        >
                                            View my instances
                                        </Button>
                                    )}
                                    {provisioning !== 0n && (
                                        <Button
                                            className="secondary"
                                            type="button"
                                            onClick={() =>
                                                applyPreset(provisioning, 0n)
                                            }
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
                            mask={panelMask}
                            instanceMask={instanceMask}
                            setMask={setPanelMask}
                            setInstanceMask={setInstanceMask}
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

function NewKeySecret({ token, close }: { token: string; close: () => void }) {
    async function copyKey() {
        try {
            await navigator.clipboard.writeText(token);
            toast.success("API key copied");
        } catch {
            toast.error("Select and copy the key manually.");
        }
    }

    return (
        <Dialog title="Save your API key" onClose={close}>
            <p className="muted">
                Copy this key now. You won’t be able to see it again.
            </p>
            <code className="api-key-token" dir="ltr">
                {token}
            </code>
            <p className="muted">
                Send it as a Bearer token in the Authorization header. Keep it
                on your server.
            </p>
            <div className="dialog-actions">
                <Button className="secondary" onClick={close}>
                    Done
                </Button>
                <Button onClick={copyKey}>
                    <Copy size={16} />
                    Copy key
                </Button>
            </div>
        </Dialog>
    );
}
