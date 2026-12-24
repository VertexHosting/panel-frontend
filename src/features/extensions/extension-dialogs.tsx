import { useState } from "react";
import {
    Check,
    Copy,
    FileUp,
    KeyRound,
    PanelsTopLeft,
    Server,
} from "lucide-react";
import { toast } from "sonner";
import { apiOrigin } from "@/lib/api";
import { bytes } from "@/lib/sizes";
import { Confirm, Dialog } from "@/components/dialogs";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    audience,
    configure,
    rotateSecret,
    uninstall,
    upload,
    updateHost,
    type Hosting,
    type Installation,
    type Permissions,
} from "./management";
import { AccessDialog } from "./access-dialog";

export type Action =
    | { kind: "install" }
    | { kind: "hosting"; host: Hosting }
    | {
          kind:
              | "replace"
              | "access"
              | "access-enable"
              | "backend"
              | "rotate"
              | "toggle"
              | "uninstall";
          item: Installation;
      };

type Callbacks = { close: () => void; changed: (id?: string) => void };

function HostingDialog({
    host,
    close,
    changed,
}: Callbacks & { host: Hosting }) {
    const [value, setValue] = useState(host.origin ?? "");
    const next = value.trim();
    const clearing = !!host.origin && !next;
    return (
        <FormDialog
            icon={Server}
            title={
                host.origin
                    ? "Edit extension origin"
                    : "Set up extension hosting"
            }
            description="All API replicas use this address to serve installed extensions. Use a dedicated hostname you control, separate from the panel and API."
            action={clearing ? "Pause hosting" : "Save origin"}
            disabled={next === (host.origin ?? "")}
            onClose={close}
            submit={async () => {
                if (next) {
                    const url = new URL(next);
                    const api = new URL(apiOrigin, location.origin);
                    if (
                        url.hostname === location.hostname ||
                        url.hostname === api.hostname
                    )
                        throw new Error(
                            "Choose a different hostname from the panel and API.",
                        );
                }
                await updateHost(host, next || null);
                changed();
                toast.success(
                    clearing
                        ? "Extension hosting paused"
                        : "Extension origin saved",
                );
            }}
        >
            <Label>
                Extension origin
                <Input
                    type="url"
                    placeholder="https://extensions.example.com"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={2048}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                />
            </Label>
            <p className="muted">
                Point this HTTPS site at the asset listener (default{" "}
                <code>127.0.0.1:22018</code>) and preserve the Host header.
                Enter the origin without a path.
            </p>
            {host.origin ? (
                <p className="muted">
                    {clearing
                        ? "This hides all extension pages until you set an origin again. Your packages and access settings stay in place."
                        : "Changing this address revokes existing frame URLs and pending sign-ins. Clear the field to pause hosting."}
                </p>
            ) : (
                <p className="muted">
                    Running the panel and API on localhost? Use{" "}
                    <code>http://127.0.0.1:22018</code> for local development.
                </p>
            )}
        </FormDialog>
    );
}

function PackageDialog({
    item,
    close,
    changed,
}: Callbacks & { item?: Installation }) {
    const [file, setFile] = useState<File>();
    return (
        <FormDialog
            icon={FileUp}
            title={item ? "Replace " + item.manifest.name : "Install extension"}
            description={
                item
                    ? "Choose a package with the same ID (" +
                      item.manifest.id +
                      "). This overwrites the current version and disables the extension for review. Your audience and backend settings stay in place."
                    : "Choose a .vpx package from a source you trust. It starts disabled so you can review it before anyone uses it."
            }
            action={item ? "Replace package" : "Install"}
            onClose={close}
            disabled={!file}
            submit={async () => {
                if (!file || !file.name.toLowerCase().endsWith(".vpx"))
                    throw new Error("Choose a .vpx package.");
                if (!file.size || file.size > 10_000_000)
                    throw new Error("Choose a nonempty package up to 10 MB.");
                const result = await upload(file, item);
                changed(result.id);
                toast.success(
                    item
                        ? "Package replaced. Review it before enabling."
                        : "Extension installed. Choose who can use it.",
                );
            }}
        >
            <Label className="blueprint-picker vpx-picker">
                <FileUp size={24} />
                <strong>
                    {file?.name || "Choose a package or drop it here"}
                </strong>
                <small>
                    {file
                        ? bytes(file.size) + " · Choose another file"
                        : ".vpx · Up to 10 MB"}
                </small>
                <input
                    type="file"
                    accept=".vpx"
                    aria-label="Extension package"
                    onChange={(event) => setFile(event.target.files?.[0])}
                />
            </Label>
        </FormDialog>
    );
}

function BackendDialog({
    item,
    close,
    changed,
}: Callbacks & { item: Installation }) {
    const [value, setValue] = useState(item.api_url ?? "");
    const url = value.trim();
    const disconnect = !!item.api_url && !url;
    const unchanged = item.api_url
        ? URL.canParse(url) && new URL(url).href === item.api_url + "/"
        : !url;
    return (
        <FormDialog
            title={item.api_url ? "Edit backend" : "Connect backend"}
            icon={PanelsTopLeft}
            description={
                "Set the service that handles sign-in for " +
                item.manifest.name +
                ". Static extensions can leave this blank."
            }
            action={
                disconnect
                    ? "Disconnect backend"
                    : item.enabled
                      ? "Save and disable"
                      : "Save backend"
            }
            disabled={unchanged}
            onClose={close}
            submit={async () => {
                await configure(item, { enabled: false, api_url: url || null });
                changed(item.id);
                toast.success(
                    disconnect
                        ? "Backend disconnected"
                        : "Backend saved. Issue a secret to connect it.",
                );
            }}
        >
            <Label>
                Backend URL
                <Input
                    type="url"
                    placeholder="https://billing.example.com"
                    autoComplete="off"
                    spellCheck={false}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                />
            </Label>
            <p className="muted">
                Use HTTPS without a path. Local development also supports HTTP
                on loopback.{item.api_url && " Clear the URL to disconnect."}
            </p>
            {(item.enabled || item.has_secret) && (
                <p className="muted">
                    Saving disables the extension
                    {item.has_secret && " and revokes its current secret"}.
                </p>
            )}
        </FormDialog>
    );
}

export function SaveSecret({
    secret,
    close,
}: {
    secret: string;
    close: () => void;
}) {
    const [copied, setCopied] = useState(false);
    async function copy() {
        try {
            await navigator.clipboard.writeText(secret);
            setCopied(true);
        } catch {
            toast.error("Select and copy the secret manually.");
        }
    }
    return (
        <Dialog
            title="Save your backend secret"
            icon={KeyRound}
            onClose={close}
            description="Copy this to your backend’s secret store now. You won’t see it again. Keep it out of the .vpx package."
        >
            <code className="vpx-secret" dir="ltr">
                {secret}
            </code>
            <div className="dialog-actions">
                <Button className="secondary" onClick={copy}>
                    {copied ? <Check /> : <Copy />}
                    {copied ? "Copied" : "Copy secret"}
                </Button>
                <Button onClick={close}>Done</Button>
            </div>
        </Dialog>
    );
}

export function ExtensionDialog({
    action,
    permissions,
    reveal,
    ...callbacks
}: Callbacks & {
    action: Action;
    permissions: Permissions;
    reveal: (secret: string) => void;
}) {
    if (action.kind === "install") return <PackageDialog {...callbacks} />;
    if (action.kind === "hosting")
        return <HostingDialog host={action.host} {...callbacks} />;
    const { item } = action;
    const { name } = item.manifest;
    const { close, changed } = callbacks;
    switch (action.kind) {
        case "replace":
            return <PackageDialog item={item} {...callbacks} />;
        case "access":
        case "access-enable":
            return (
                <AccessDialog
                    item={item}
                    permissions={permissions}
                    enable={action.kind === "access-enable"}
                    {...callbacks}
                />
            );
        case "backend":
            return <BackendDialog item={item} {...callbacks} />;
        case "rotate":
            return (
                <Confirm
                    title={
                        item.has_secret
                            ? "Rotate backend secret?"
                            : "Issue backend secret?"
                    }
                    description={
                        "For " +
                        name +
                        " at " +
                        item.api_url +
                        ". " +
                        (item.has_secret
                            ? "The old secret stops working immediately. Update your backend with the new secret to restore sign-in."
                            : "Save the secret on your backend. You’ll only see it once.")
                    }
                    action={item.has_secret ? "Rotate secret" : "Issue secret"}
                    tone={item.has_secret ? "danger" : "primary"}
                    onClose={close}
                    onConfirm={async () => {
                        const { secret } = await rotateSecret(item);
                        reveal(secret);
                        changed(item.id);
                    }}
                />
            );
        case "toggle":
            return (
                <Confirm
                    title={(item.enabled ? "Disable " : "Enable ") + name + "?"}
                    description={
                        item.enabled
                            ? "This removes the extension from the panel on refresh and revokes pending sign-ins. Your settings stay in place."
                            : audience(item) +
                              " will have access. Only enable code you trust. It can see what users enter in its pages." +
                              (item.api_url
                                  ? " Sign-in uses " + item.api_url + "."
                                  : "")
                    }
                    action={item.enabled ? "Disable" : "Enable"}
                    tone={item.enabled ? "danger" : "primary"}
                    onClose={close}
                    onConfirm={async () => {
                        await configure(item, { enabled: !item.enabled });
                        changed(item.id);
                        toast.success(
                            name + (item.enabled ? " disabled" : " enabled"),
                        );
                    }}
                />
            );
        case "uninstall":
            return (
                <Confirm
                    title={"Uninstall " + name + "?"}
                    description="This permanently removes the package, access settings and backend secret from vPanel. Download a copy first if you want to keep the package."
                    action="Uninstall"
                    onClose={close}
                    onConfirm={async () => {
                        await uninstall(item);
                        changed();
                        toast.success(name + " uninstalled");
                    }}
                />
            );
    }
}
