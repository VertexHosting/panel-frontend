"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Globe, KeyRound, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/features/auth/session";
import { usePanelConfig } from "./panel-config";
import { CheckSmtp, SmtpForm, smtpSummary, type Smtp } from "./smtp-settings";

const path = "/panel-config/settings";
type Settings = {
    revision: string;
    email_from_name: string;
    email_from_address: string;
    mail_provider: "resend" | "smtp" | "disabled";
    smtp: Smtp | null;
    smtp_password_configured: boolean;
    resend_configured: boolean;
    frontend_url: string;
    show_branding?: boolean;
};

export function PanelSettings() {
    const remote = useApiData<Settings>(path);
    if (remote.error) {
        return <ErrorNotice message={remote.error} retry={remote.refresh} />;
    }
    if (!remote.data) return <Skeleton />;
    return <SettingsCard initial={remote.data} />;
}

function SettingsCard({ initial }: { initial: Settings }) {
    const { access } = useAuth();
    const { refresh: refreshPanel } = usePanelConfig();
    const [savingBranding, setSavingBranding] = useState(false);
    const [current, setCurrent] = useState(initial);
    const [editing, setEditing] = useState<
        "sender" | "key" | "url" | "provider" | "smtp" | "remove-smtp" | null
    >(null);
    const [moved, setMoved] = useState(false);
    const close = () => setEditing(null);

    const save = (form: FormData) => update(Object.fromEntries(form));
    const smtp = current.smtp;
    const usingSmtp = current.mail_provider === "smtp";
    const emailOff = current.mail_provider === "disabled";
    const canSwitch = hasPermission(access, Permission.PanelConfigMailProvider);
    const canEditBranding =
        hasPermission(access, Permission.PanelConfigView) &&
        hasPermission(access, Permission.PanelConfigUpdate) &&
        hasPermission(access, Permission.PanelConfigActivate);
    const removingLastProvider = usingSmtp && !current.resend_configured;
    const keyAction = current.resend_configured ? "Replace key" : "Add key";

    async function update(changes: Record<string, unknown>) {
        const updated = await api<Settings>(path, "PATCH", {
            revision: current.revision,
            ...changes,
        });
        setCurrent(updated);
        if ("frontend_url" in changes) {
            setMoved(
                new URL(updated.frontend_url).origin !== window.location.origin,
            );
        }
        toast.success(
            changes.clear_smtp
                ? "SMTP settings removed"
                : "Panel settings saved",
        );
    }

    async function changeBranding(enabled: boolean) {
        if (savingBranding || moved || !canEditBranding) return;
        setSavingBranding(true);
        try {
            await update({ show_branding: enabled });
            await refreshPanel();
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Couldn’t save branding settings.",
            );
        } finally {
            setSavingBranding(false);
        }
    }

    return (
        <section className="surface-panel admin-block mb-[32px]">
            <h2>Email and frontend</h2>
            <dl className="admin-facts panel-settings">
                <div>
                    <dt>
                        <Mail size={15} /> Email sender
                    </dt>
                    <dd>
                        {current.email_from_name
                            ? current.email_from_name +
                              " <" +
                              current.email_from_address +
                              ">"
                            : current.email_from_address}
                    </dd>
                    {hasPermission(access, Permission.PanelConfigEmail) &&
                        !moved && (
                            <dd>
                                <Button
                                    size="sm"
                                    className="secondary"
                                    onClick={() => setEditing("sender")}
                                >
                                    Edit sender
                                </Button>
                            </dd>
                        )}
                </div>
                <div>
                    <dt>
                        <Send size={15} /> Email provider
                    </dt>
                    <dd>{emailOff ? "Off" : usingSmtp ? "SMTP" : "Resend"}</dd>
                    {canSwitch && !moved && (
                        <dd>
                            <Button
                                size="sm"
                                className="secondary"
                                onClick={() => setEditing("provider")}
                            >
                                Change provider
                            </Button>
                        </dd>
                    )}
                </div>
                <div>
                    <dt>
                        <Globe size={15} /> Frontend URL
                    </dt>
                    <dd>{current.frontend_url}</dd>
                    {hasPermission(access, Permission.PanelConfigFrontendUrl) &&
                        !moved && (
                            <dd>
                                <Button
                                    size="sm"
                                    className="secondary"
                                    onClick={() => setEditing("url")}
                                >
                                    Change URL
                                </Button>
                            </dd>
                        )}
                </div>
            </dl>
            {emailOff && (
                <p className="notice" role="status">
                    Email is off. New registrations, account setup, password
                    resets and email changes are unavailable until a provider is
                    enabled. Verified accounts can sign in without new IP
                    checks.
                </p>
            )}
            <div className="mail-servers">
                <div className="admin-record admin-line">
                    <div>
                        <strong>Resend API key</strong>
                        <small>
                            {current.resend_configured
                                ? "Configured"
                                : "No key saved"}
                        </small>
                    </div>
                    {hasPermission(access, Permission.PanelConfigResendKey) &&
                        !moved && (
                            <Button
                                size="sm"
                                className="secondary"
                                onClick={() => setEditing("key")}
                            >
                                {keyAction}
                            </Button>
                        )}
                </div>
                <div className="admin-record admin-line">
                    <div>
                        <strong>SMTP server</strong>
                        <small>
                            {smtp ? smtpSummary(smtp) : "No server configured"}
                        </small>
                        {usingSmtp &&
                            hasPermission(access, Permission.PanelConfigSmtp) &&
                            !canSwitch && (
                                <small>
                                    Ask a provider admin to switch away from
                                    SMTP before removing it.
                                </small>
                            )}
                    </div>
                    {hasPermission(access, Permission.PanelConfigSmtp) &&
                        !moved && (
                            <div className="admin-tools">
                                {smtp && (
                                    <CheckSmtp revision={current.revision} />
                                )}
                                {smtp && (!usingSmtp || canSwitch) && (
                                    <Button
                                        size="sm"
                                        variant="destructive"
                                        className="danger"
                                        onClick={() =>
                                            setEditing("remove-smtp")
                                        }
                                    >
                                        Remove SMTP
                                    </Button>
                                )}
                                <Button
                                    size="sm"
                                    className="secondary"
                                    onClick={() => setEditing("smtp")}
                                >
                                    {smtp ? "Edit SMTP" : "Set up SMTP"}
                                </Button>
                            </div>
                        )}
                </div>
                {typeof current.show_branding === "boolean" && (
                    <div className="admin-record admin-line">
                        <div>
                            <strong id="branding-label">
                                Show vPanel branding
                            </strong>
                            <small id="branding-details">
                                Show credits on sign-in pages, in account emails
                                and in the sidebar or footer. Include About
                                vPanel in the account menu.
                            </small>
                        </div>
                        {canEditBranding && !moved ? (
                            <Switch
                                aria-labelledby="branding-label"
                                aria-describedby="branding-details"
                                aria-busy={savingBranding}
                                checked={current.show_branding}
                                disabled={savingBranding}
                                onCheckedChange={changeBranding}
                            />
                        ) : (
                            <span className="muted">
                                {current.show_branding ? "On" : "Off"}
                            </span>
                        )}
                    </div>
                )}
            </div>
            {moved && (
                <p className="notice" role="status">
                    Browser access has moved.{" "}
                    <a href={current.frontend_url} rel="noreferrer">
                        Open the new panel address
                    </a>{" "}
                    to continue.
                </p>
            )}
            <AnimatePresence>
                {editing === "remove-smtp" && smtp && (
                    <Confirm
                        key="remove-smtp"
                        title={
                            removingLastProvider
                                ? "Remove SMTP and turn off email?"
                                : "Remove SMTP settings?"
                        }
                        description={
                            "This deletes the saved server and login for " +
                            smtp.host +
                            ". " +
                            (removingLastProvider
                                ? "This is your only provider. New registrations, account setup, password resets and email changes will stop. Verified accounts can sign in without new IP checks until you enable a provider."
                                : usingSmtp
                                  ? "All new account emails will use the saved Resend key. Make sure Resend allows your sender address."
                                  : "Your current email delivery setting will stay the same.")
                        }
                        action={
                            removingLastProvider
                                ? "Remove and turn off email"
                                : usingSmtp
                                  ? "Switch to Resend and remove"
                                  : "Remove SMTP"
                        }
                        confirmation={
                            removingLastProvider ? "DISABLE" : undefined
                        }
                        onClose={close}
                        onConfirm={() =>
                            update({
                                clear_smtp: true,
                                mail_provider: usingSmtp
                                    ? removingLastProvider
                                        ? "disabled"
                                        : "resend"
                                    : undefined,
                            })
                        }
                    />
                )}
                {editing === "smtp" && (
                    <SmtpForm
                        key="smtp"
                        initial={smtp}
                        active={usingSmtp}
                        hasPassword={current.smtp_password_configured}
                        close={close}
                        save={update}
                    />
                )}
                {editing === "provider" && (
                    <ProviderForm
                        key="provider"
                        current={current}
                        close={close}
                        save={save}
                    />
                )}
                {editing === "sender" && (
                    <FormDialog
                        key="sender"
                        title="Edit email sender"
                        icon={Mail}
                        description="Use an address your email provider allows. Both providers use the same sender."
                        action="Save sender"
                        onClose={close}
                        submit={save}
                    >
                        <Label>
                            Sender name (optional)
                            <Input
                                name="email_from_name"
                                placeholder="Vertex"
                                maxLength={100}
                                defaultValue={current.email_from_name}
                                autoComplete="off"
                            />
                        </Label>
                        <Label>
                            Sender address
                            <Input
                                name="email_from_address"
                                type="email"
                                placeholder="accounts@example.com"
                                defaultValue={current.email_from_address}
                                required
                                maxLength={254}
                                autoComplete="off"
                                spellCheck={false}
                            />
                        </Label>
                    </FormDialog>
                )}
                {editing === "key" && (
                    <FormDialog
                        key="key"
                        title={
                            current.resend_configured
                                ? "Replace Resend API key"
                                : "Add Resend API key"
                        }
                        icon={KeyRound}
                        description="Use a key allowed to send from your sender domain. You won’t be able to view it again here."
                        action={keyAction}
                        onClose={close}
                        submit={save}
                    >
                        <Label>
                            New API key
                            <Input
                                name="resend_api_key"
                                type="password"
                                autoComplete="new-password"
                                required
                                maxLength={1024}
                                placeholder="re_…"
                                spellCheck={false}
                            />
                        </Label>
                    </FormDialog>
                )}
                {editing === "url" && (
                    <FrontendUrlForm
                        key="url"
                        initial={current.frontend_url}
                        close={close}
                        save={save}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}

function ProviderForm({
    current,
    close,
    save,
}: {
    current: Settings;
    close: () => void;
    save: (form: FormData) => Promise<void>;
}) {
    const [provider, setProvider] = useState(current.mail_provider);
    const disabling = provider === "disabled";
    const missing =
        (provider === "smtp" && !current.smtp) ||
        (provider === "resend" && !current.resend_configured);
    return (
        <FormDialog
            title="Change email provider"
            icon={Send}
            description="This affects all account emails, including password resets. Saved credentials for both providers are retained."
            action={disabling ? "Turn off email" : "Switch provider"}
            confirmation={
                disabling && current.mail_provider !== "disabled"
                    ? "DISABLE"
                    : undefined
            }
            disabled={missing || provider === current.mail_provider}
            onClose={close}
            submit={save}
        >
            <Label>
                Email provider
                <NativeSelect
                    name="mail_provider"
                    value={provider}
                    onChange={(e) =>
                        setProvider(e.target.value as Settings["mail_provider"])
                    }
                >
                    <option value="resend">Resend</option>
                    <option value="smtp">SMTP</option>
                    <option value="disabled">Off</option>
                </NativeSelect>
            </Label>
            {disabling ? (
                <p className="notice error">
                    New registrations, account setup, verification emails,
                    password resets and email changes are unavailable while
                    email is off. Verified accounts can sign in without new IP
                    checks.
                </p>
            ) : missing ? (
                <p className="notice">
                    {provider === "smtp"
                        ? "Set up SMTP in Email and frontend first."
                        : "Add a Resend API key in Email and frontend first."}
                </p>
            ) : (
                <p className="muted">
                    Mail from <strong>{current.email_from_address}</strong> will
                    go through{" "}
                    <strong>
                        {provider === "smtp" ? current.smtp?.host : "Resend"}
                    </strong>
                    .
                </p>
            )}
        </FormDialog>
    );
}

function FrontendUrlForm({
    initial,
    close,
    save,
}: {
    initial: string;
    close: () => void;
    save: (form: FormData) => Promise<void>;
}) {
    const [url, setUrl] = useState(initial);
    const target = URL.canParse(url) ? new URL(url) : null;

    return (
        <FormDialog
            title="Change frontend URL"
            icon={Globe}
            description="Verification and password reset links will point here. Only this origin will be trusted for browser requests and new WebSocket connections."
            action="Change URL"
            onClose={close}
            submit={save}
            disabled={!target?.host || target.href === initial}
            confirmation={target?.host}
        >
            <Label>
                Frontend URL
                <Input
                    name="frontend_url"
                    type="url"
                    value={url}
                    onChange={(event) => setUrl(event.target.value)}
                    required
                    maxLength={2048}
                    placeholder="https://panel.example.com/"
                    autoComplete="off"
                    spellCheck={false}
                />
            </Label>
            <p className="notice">
                Set up the new address first. Changing the origin immediately
                blocks changes from the old address.
            </p>
        </FormDialog>
    );
}
