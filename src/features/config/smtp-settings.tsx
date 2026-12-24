"use client";

import { useState } from "react";
import { LoaderCircle, Server } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";

export type Smtp = {
    host: string;
    port: number;
    security: "starttls" | "tls";
    username: string;
};

export function smtpSummary(server: Smtp) {
    const host = server.host.includes(":")
        ? "[" + server.host + "]"
        : server.host;
    const mode = server.security === "tls" ? "Implicit TLS" : "STARTTLS";
    const login = server.username ? "Login enabled" : "Trusted relay";
    return [host + ":" + server.port, mode, login].join(" · ");
}

export function CheckSmtp({ revision }: { revision: string }) {
    const [busy, setBusy] = useState(false);

    async function check() {
        setBusy(true);
        try {
            await api("/panel-config/settings/smtp/check", "POST", {
                revision,
            });
            toast.success("SMTP connection verified", {
                description:
                    "The server accepted the connection. No email was sent.",
            });
        } catch (error) {
            toast.error((error as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <Button size="sm" variant="ghost" onClick={check} disabled={busy}>
            {busy && <LoaderCircle className="spin" />}
            {busy ? "Checking…" : "Check connection"}
        </Button>
    );
}

export function SmtpForm({
    initial,
    active,
    hasPassword,
    close,
    save,
}: {
    initial: Smtp | null;
    active: boolean;
    hasPassword: boolean;
    close: () => void;
    save: (changes: { smtp: Smtp; smtp_password?: string }) => Promise<void>;
}) {
    const [host, setHost] = useState(initial?.host ?? "");
    const [port, setPort] = useState(String(initial?.port ?? 587));
    const [security, setSecurity] = useState<Smtp["security"]>(
        initial?.security ?? "starttls",
    );
    const [login, setLogin] = useState(initial ? !!initial.username : true);
    const [username, setUsername] = useState(initial?.username ?? "");
    const keepPassword =
        hasPassword &&
        initial?.host === host.trim().toLowerCase() &&
        initial.port === Number(port) &&
        initial.security === security &&
        initial.username === username;

    function changeMode(mode: Smtp["security"]) {
        if (port === "587" || port === "465")
            setPort(mode === "tls" ? "465" : "587");
        setSecurity(mode);
    }

    return (
        <FormDialog
            title={initial ? "Edit SMTP server" : "Set up SMTP"}
            icon={Server}
            description={
                active
                    ? "SMTP is active. Saving changes affects the next account email, including password resets."
                    : "Save the server, check the connection, then switch providers when you’re ready."
            }
            action="Save SMTP settings"
            onClose={close}
            submit={async (form) => {
                const password = form.get("smtp_password");
                await save({
                    smtp: {
                        host: host.trim(),
                        port: Number(port),
                        security,
                        username: login ? username : "",
                    },
                    smtp_password:
                        login && password ? String(password) : undefined,
                });
            }}
        >
            <Label>
                Server hostname
                <Input
                    required
                    value={host}
                    onChange={(e) => setHost(e.target.value)}
                    placeholder="smtp.example.com"
                    maxLength={253}
                    spellCheck={false}
                    autoComplete="off"
                />
            </Label>
            <div className="guest-grid">
                <Label>
                    Encryption
                    <NativeSelect
                        value={security}
                        onChange={(event) =>
                            changeMode(event.target.value as Smtp["security"])
                        }
                    >
                        <option value="starttls">STARTTLS</option>
                        <option value="tls">Implicit TLS</option>
                    </NativeSelect>
                </Label>
                <Label>
                    Port
                    <Input
                        type="number"
                        required
                        min={1}
                        max={65535}
                        value={port}
                        onChange={(event) => setPort(event.target.value)}
                    />
                </Label>
            </div>
            <Label className="guest-toggle">
                Use authentication
                <Switch checked={login} onCheckedChange={setLogin} />
            </Label>
            {login ? (
                <>
                    <Label>
                        Username
                        <Input
                            required
                            maxLength={320}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            autoComplete="off"
                            spellCheck={false}
                            placeholder="accounts@example.com"
                        />
                    </Label>
                    <Label>
                        Password
                        <Input
                            key={keepPassword ? "stored" : "new"}
                            type="password"
                            autoComplete="new-password"
                            name="smtp_password"
                            required={!keepPassword}
                            maxLength={4096}
                            placeholder={
                                keepPassword
                                    ? "Leave blank to keep the saved password"
                                    : "SMTP password or app password"
                            }
                        />
                    </Label>
                    {hasPassword && !keepPassword && (
                        <p className="muted">
                            Enter a password for the new connection. Saved
                            passwords only work with the original server and
                            login.
                        </p>
                    )}
                </>
            ) : (
                <p className="muted">
                    Only use this for a relay that trusts the panel host. TLS
                    stays required.
                    {hasPassword && " Saving will remove the stored login."}
                </p>
            )}
        </FormDialog>
    );
}
