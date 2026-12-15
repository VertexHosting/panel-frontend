"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Globe, KeyRound, Mail } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { allowed, useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import { ErrorNotice, Skeleton } from "@/components/common";
import { Form } from "@/components/instances/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const path = "/panel-config/settings";
type Settings = {
    revision: string;
    email_from_name: string;
    email_from_address: string;
    resend_configured: boolean;
    frontend_url: string;
};

export function PanelSettings() {
    const remote = useData<Settings>(path);
    if (remote.error) {
        return <ErrorNotice message={remote.error} retry={remote.refresh} />;
    }
    if (!remote.data) return <Skeleton />;
    return <SettingsCard initial={remote.data} />;
}

function SettingsCard({ initial }: { initial: Settings }) {
    const { access } = useAuth();
    const [current, setCurrent] = useState(initial);
    const [editing, setEditing] = useState<"sender" | "key" | "url" | null>(
        null,
    );
    const [moved, setMoved] = useState(false);
    const close = () => setEditing(null);

    async function save(form: FormData) {
        const updated = await api<Settings>(path, "PATCH", {
            revision: current.revision,
            ...Object.fromEntries(form),
        });
        setCurrent(updated);
        if (form.has("frontend_url")) {
            setMoved(
                new URL(updated.frontend_url).origin !== window.location.origin,
            );
        }
        toast.success("Panel settings saved");
    }

    return (
        <section className="surface-panel admin-block">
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
                    {allowed(access, 157) && !moved && (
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
                        <KeyRound size={15} /> Resend API key
                    </dt>
                    <dd>
                        {current.resend_configured ? "Configured" : "Missing"}
                    </dd>
                    {allowed(access, 158) && !moved && (
                        <dd>
                            <Button
                                size="sm"
                                className="secondary"
                                onClick={() => setEditing("key")}
                            >
                                Replace key
                            </Button>
                        </dd>
                    )}
                </div>
                <div>
                    <dt>
                        <Globe size={15} /> Frontend URL
                    </dt>
                    <dd>{current.frontend_url}</dd>
                    {allowed(access, 159) && !moved && (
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
                {editing === "sender" && (
                    <Form
                        key="sender"
                        title="Edit email sender"
                        icon={Mail}
                        description="Use a sender on a domain verified in Resend. This applies to all account emails."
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
                    </Form>
                )}
                {editing === "key" && (
                    <Form
                        key="key"
                        title="Replace Resend API key"
                        icon={KeyRound}
                        description="Use a key allowed to send from your sender domain. The next email will use this key. You won’t be able to view it again here."
                        action="Replace key"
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
                    </Form>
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
        <Form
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
        </Form>
    );
}
