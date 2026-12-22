"use client";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import { LoaderCircle, Eye, EyeOff } from "lucide-react";
import { Confirm } from "./common";
import { api, ApiError, type User } from "@/lib/api";

type Field = { key: string; label: string; type?: string };
export type FormSpec = {
    title: string;
    path: string;
    method?: string;
    fields: Field[];
    hint?: string;
    danger?: boolean;
};
export const authForms: Record<string, FormSpec> = {
    "/login": {
        title: "Sign in",
        path: "/auth/login",
        fields: [
            { key: "email", label: "Email", type: "email" },
            { key: "password", label: "Password", type: "password" },
        ],
    },
    "/register": {
        title: "Create account",
        path: "/auth/register",
        hint: "Use at least 15 characters for your password. Verify your email before signing in.",
        fields: [
            { key: "name", label: "Name" },
            { key: "username", label: "Username" },
            { key: "email", label: "Email", type: "email" },
            { key: "password", label: "Password", type: "password" },
        ],
    },
    "/forgot-password": {
        title: "Reset your password",
        path: "/auth/forgot-password",
        fields: [{ key: "email", label: "Email", type: "email" }],
    },
    "/resend-verification": {
        title: "Resend verification",
        path: "/auth/resend-verification",
        fields: [{ key: "email", label: "Email", type: "email" }],
    },
    "/auth/verify-email": {
        title: "Verify email",
        path: "/auth/verify-email",
        fields: [{ key: "token", label: "Verification code" }],
    },
    "/auth/recognize-ip": {
        title: "Review sign-in",
        path: "/auth/recognize-ip",
        fields: [{ key: "token", label: "Sign-in code" }],
    },
    "/auth/setup": {
        title: "Set up your account",
        path: "/auth/setup",
        hint: "Choose a password with at least 15 characters. This will also verify your email.",
        fields: [
            { key: "token", label: "Setup code" },
            { key: "password", label: "Password", type: "password" },
        ],
    },
    "/auth/reset-password": {
        title: "Set a new password",
        path: "/auth/reset-password",
        fields: [
            { key: "token", label: "Reset code" },
            { key: "password", label: "New password", type: "password" },
        ],
    },
    "/auth/verify-email-change": {
        title: "Confirm email change",
        path: "/auth/verify-email-change",
        fields: [{ key: "token", label: "Confirmation code" }],
    },
};

export function AccountForm({
    spec,
    initial = {},
    onUser,
    onSignedOut,
}: {
    spec: FormSpec;
    initial?: Record<string, string>;
    onUser?: (user: User) => void | Promise<void>;
    onSignedOut?: () => void;
}) {
    const router = useRouter();
    const resetRequest = spec.path === "/auth/forgot-password";
    const [confirming, setConfirming] = useState(false);
    const [values, setValues] = useState(initial);
    const [visible, setVisible] = useState<Record<string, boolean>>({});
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{
        error: boolean;
        checkEmail?: boolean;
        message: string;
    } | null>(null);

    async function submit() {
        setBusy(true);
        setFeedback(null);
        try {
            const body = Object.fromEntries(
                spec.fields.map((field) => [
                    field.key,
                    values[field.key] ?? "",
                ]),
            );
            const result = await api<User | string>(
                spec.path,
                spec.method ?? "POST",
                body,
            );
            if (spec.path === "/auth/setup") {
                toast.success("Account ready. You can now sign in.");
                router.replace("/login");
                return;
            }
            if (spec.path === "/auth/login") {
                await onUser?.(await api<User>("/me"));
                router.replace("/");
            } else if (spec.path === "/me" && spec.method === "PATCH")
                await onUser?.(result as User);
            else if (
                spec.method === "DELETE" ||
                spec.path === "/me/password" ||
                spec.path === "/auth/verify-email-change"
            ) {
                onSignedOut?.();
                router.replace("/login");
            }
            if (spec.method === "PATCH") toast.success("Profile saved.");
            setFeedback({
                error: false,
                message: typeof result === "string" ? result : "Changes saved.",
            });
            setValues((previous) =>
                Object.fromEntries(
                    Object.entries(previous).filter(
                        ([key]) => !key.includes("password") && key !== "token",
                    ),
                ),
            );
        } catch (error) {
            if (
                spec.path === "/auth/login" &&
                error instanceof ApiError &&
                (error.reason === "unrecognized_ip" ||
                    error.reason === "login_email_cooldown")
            ) {
                setVisible({});
                setValues({ email: values.email, password: "" });
                setFeedback({
                    error: false,
                    checkEmail: true,
                    message: error.message,
                });
                return;
            }
            setFeedback({
                error: true,
                message:
                    error instanceof Error
                        ? error.message
                        : "Unable to save changes.",
            });
        } finally {
            setBusy(false);
        }
    }
    return (
        <>
            {" "}
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    if (busy) return;
                    if (
                        spec.danger ||
                        resetRequest ||
                        spec.path === "/me/password" ||
                        spec.path === "/me/email"
                    )
                        setConfirming(true);
                    else void submit();
                }}
            >
                {spec.fields
                    .filter((field) => field.key !== "token" || !initial.token)
                    .map((field) => (
                        <Label key={field.key}>
                            {field.label}
                            <span className="field-control">
                                <Input
                                    name={field.key}
                                    placeholder={
                                        field.key === "email"
                                            ? "alex@example.com"
                                            : field.key === "password" &&
                                                spec.path === "/auth/login"
                                              ? "Enter your password"
                                              : undefined
                                    }
                                    aria-label={field.label}
                                    disabled={busy}
                                    type={
                                        field.type === "password" &&
                                        visible[field.key]
                                            ? "text"
                                            : (field.type ?? "text")
                                    }
                                    required
                                    value={values[field.key] ?? ""}
                                    autoComplete={
                                        field.key === "current_password" ||
                                        (field.key === "password" &&
                                            spec.path === "/auth/login")
                                            ? "current-password"
                                            : field.type === "password"
                                              ? "new-password"
                                              : field.key === "email"
                                                ? "email"
                                                : field.key === "username"
                                                  ? "username"
                                                  : "off"
                                    }
                                    minLength={
                                        field.type === "password" &&
                                        field.key !== "current_password" &&
                                        spec.path !== "/auth/login"
                                            ? 15
                                            : undefined
                                    }
                                    onChange={(event) =>
                                        setValues((previous) => ({
                                            ...previous,
                                            [field.key]: event.target.value,
                                        }))
                                    }
                                />
                                {field.type === "password" && (
                                    <Button
                                        className="field-reveal"
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        aria-label={`${visible[field.key] ? "Hide" : "Show"} ${field.label.toLowerCase()}`}
                                        aria-pressed={Boolean(
                                            visible[field.key],
                                        )}
                                        onClick={() =>
                                            setVisible((previous) => ({
                                                ...previous,
                                                [field.key]:
                                                    !previous[field.key],
                                            }))
                                        }
                                    >
                                        {visible[field.key] ? (
                                            <EyeOff size={17} />
                                        ) : (
                                            <Eye size={17} />
                                        )}
                                    </Button>
                                )}
                            </span>
                        </Label>
                    ))}
                {spec.hint && <p className="muted">{spec.hint}</p>}
                {feedback && (
                    <p
                        className={
                            feedback.checkEmail
                                ? "notice"
                                : `notice ${feedback.error ? "error" : "success"}`
                        }
                        role="status"
                    >
                        {feedback.checkEmail ? (
                            <span>
                                <strong>New sign-in location</strong>
                                <br />
                                {feedback.message}
                            </span>
                        ) : (
                            feedback.message
                        )}
                    </p>
                )}
                <Button
                    className={spec.danger ? "danger" : "primary"}
                    disabled={
                        busy ||
                        (spec.method === "PATCH" &&
                            spec.fields.every(
                                (field) =>
                                    (values[field.key] ?? "") ===
                                    (initial[field.key] ?? ""),
                            ))
                    }
                >
                    {busy && <LoaderCircle size={16} className="spinner" />}
                    {busy
                        ? spec.path === "/auth/login"
                            ? "Signing in…"
                            : spec.path === "/auth/register"
                              ? "Creating account…"
                              : spec.path.includes("verify")
                                ? "Verifying…"
                                : "Saving…"
                        : spec.title}
                </Button>
            </form>
            <AnimatePresence propagate>
                {confirming && resetRequest && (
                    <Confirm
                        title="Send password reset email?"
                        description={`If ${values.email.trim()} belongs to a verified account, we’ll send a reset link that expires in 30 minutes.`}
                        action="Send reset link"
                        tone="primary"
                        onClose={() => setConfirming(false)}
                        onConfirm={submit}
                    />
                )}
                {confirming && !resetRequest && (
                    <Confirm
                        title={
                            spec.danger
                                ? "Delete your account?"
                                : spec.path === "/me/password"
                                  ? "Change your password?"
                                  : "Change your email?"
                        }
                        description={
                            spec.danger
                                ? "Your account will be permanently deleted. This cannot be undone."
                                : spec.path === "/me/password"
                                  ? "All devices will sign out and API keys will be revoked. You’ll need to sign in again with your new password."
                                  : "We’ll send a confirmation link to your new email address."
                        }
                        action={spec.title}
                        onClose={() => setConfirming(false)}
                        onConfirm={submit}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
