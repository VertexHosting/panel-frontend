"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePresence } from "motion/react";
import {
    X,
    LoaderCircle,
    Inbox,
    AlertCircle,
    type LucideIcon,
} from "lucide-react";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { Badge as ShadcnBadge } from "./ui/badge";
import { Skeleton as ShadcnSkeleton } from "./ui/skeleton";
import { Alert, AlertDescription } from "./ui/alert";
import {
    Dialog as DialogRoot,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from "./ui/dialog";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
    AlertDialogAction,
} from "./ui/alert-dialog";

export function PageHeader({
    title,
    description,
    actions,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
}) {
    return (
        <div data-vp="page-header" className="page-header">
            <div>
                <h1>{title}</h1>
                {description && <p className="muted">{description}</p>}
            </div>
            {actions && (
                <div data-vp="page-actions" className="page-actions">
                    {actions}
                </div>
            )}
        </div>
    );
}
export function Badge({
    children,
    warning = false,
}: {
    children: ReactNode;
    warning?: boolean;
}) {
    return (
        <ShadcnBadge
            variant="outline"
            className={`badge ${warning ? "warning" : ""}`}
        >
            <span className="status-dot" />
            {children}
        </ShadcnBadge>
    );
}
export function Empty({
    title,
    description,
    action,
    showIcon = true,
}: {
    title: string;
    description: string;
    action?: ReactNode;
    showIcon?: boolean;
}) {
    return (
        <div className="empty-state">
            {showIcon && <Inbox size={28} />}
            <h2>{title}</h2>
            <p className="muted">{description}</p>
            {action}
        </div>
    );
}
export function Skeleton() {
    return (
        <div className="skeleton-group" role="status" aria-label="Loading">
            <ShadcnSkeleton className="skeleton" />
            <ShadcnSkeleton className="skeleton" />
            <ShadcnSkeleton className="skeleton" />
        </div>
    );
}
export function ErrorNotice({
    message,
    retry,
}: {
    message: string;
    retry?: () => void;
}) {
    return (
        <Alert variant="destructive" className="notice error">
            <AlertCircle size={16} />
            <AlertDescription className="notice-description">
                {message}
            </AlertDescription>
            {retry && (
                <Button variant="ghost" className="text-button" onClick={retry}>
                    Try again
                </Button>
            )}
        </Alert>
    );
}
// Keep conditionally rendered popups alive until Radix's CSS exit has finished.
function usePopupPresence() {
    const [present, finish] = usePresence();
    const content = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (present || !finish) return;
        const style = content.current
            ? getComputedStyle(content.current)
            : null;
        const seconds = (value: string) =>
            value
                .split(",")
                .map((item) =>
                    item.trim().endsWith("ms")
                        ? parseFloat(item)
                        : parseFloat(item) * 1000,
                );
        const duration =
            style && style.animationName !== "none"
                ? Math.max(...seconds(style.animationDuration)) +
                  Math.max(...seconds(style.animationDelay))
                : 0;
        const timer = setTimeout(
            finish,
            Math.max(0, duration) + (duration ? 34 : 0),
        );
        return () => clearTimeout(timer);
    }, [present, finish]);
    return {
        present,
        content,
        onAnimationEnd: (event: React.AnimationEvent<HTMLDivElement>) => {
            if (!present && event.target === event.currentTarget) finish?.();
        },
    };
}
export function Dialog({
    title,
    icon: Icon,
    description,
    children,
    onClose,
}: {
    title: string;
    icon?: LucideIcon;
    description?: string;
    children: ReactNode;
    onClose: () => void;
}) {
    const popup = usePopupPresence();
    const trigger = useRef<HTMLElement | null>(
        typeof document !== "undefined"
            ? (document.activeElement as HTMLElement)
            : null,
    );
    return (
        <DialogRoot
            open={popup.present}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent
                ref={popup.content}
                onAnimationEnd={popup.onAnimationEnd}
                className={
                    Icon ? "vertex-dialog creation-dialog" : "vertex-dialog"
                }
                showCloseButton={false}
                onEscapeKeyDown={(event) => {
                    const target = event.target;
                    if (
                        target instanceof HTMLInputElement &&
                        target.hasAttribute("data-member-search") &&
                        target.value
                    ) {
                        event.preventDefault();
                    }
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (trigger.current?.isConnected)
                        trigger.current.focus({ preventScroll: true });
                }}
            >
                <div className="dialog-heading">
                    <DialogTitle>
                        {Icon && (
                            <span className="dialog-symbol">
                                <Icon size={18} aria-hidden />
                            </span>
                        )}
                        {title}
                    </DialogTitle>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="icon-button"
                        onClick={onClose}
                        aria-label="Cancel"
                    >
                        <X size={18} />
                    </Button>
                </div>
                <DialogDescription
                    className={description ? "dialog-description" : "sr-only"}
                >
                    {description ??
                        "Use the controls below or press Escape to cancel."}
                </DialogDescription>
                {children}
            </DialogContent>
        </DialogRoot>
    );
}
export function Confirm({
    title,
    description,
    action,
    tone = "danger",
    confirmation,
    children,
    onConfirm,
    onClose,
}: {
    title: string;
    description: string;
    action: string;
    tone?: "primary" | "danger";
    confirmation?: string;
    children?: ReactNode;
    onConfirm: () => void | Promise<void>;
    onClose: () => void;
}) {
    const [typed, setTyped] = useState("");
    const confirmed = !confirmation || typed === confirmation;
    const popup = usePopupPresence();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const trigger = useRef<HTMLElement | null>(
        typeof document !== "undefined"
            ? (document.activeElement as HTMLElement)
            : null,
    );
    return (
        <AlertDialog
            open={popup.present}
            onOpenChange={(open) => {
                if (!open && !busy) onClose();
            }}
        >
            <AlertDialogContent
                ref={popup.content}
                onAnimationEnd={popup.onAnimationEnd}
                className="vertex-dialog"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (trigger.current?.isConnected)
                        trigger.current.focus({ preventScroll: true });
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {children && <fieldset disabled={busy}>{children}</fieldset>}
                {confirmation && (
                    <Label>
                        Type “{confirmation}” to confirm
                        <Input
                            autoComplete="off"
                            spellCheck={false}
                            disabled={busy}
                            value={typed}
                            onChange={(event) => setTyped(event.target.value)}
                        />
                    </Label>
                )}
                {error && <ErrorNotice message={error} />}
                <AlertDialogFooter className="dialog-actions">
                    <AlertDialogCancel
                        className="secondary"
                        disabled={busy}
                        onClick={onClose}
                    >
                        Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                        className={tone}
                        disabled={busy || !confirmed}
                        onClick={async (event) => {
                            event.preventDefault();
                            if (busy || !confirmed) return;
                            try {
                                const task = onConfirm();
                                if (task) {
                                    setBusy(true);
                                    await task;
                                }
                                onClose();
                            } catch (error) {
                                setError((error as Error).message);
                            } finally {
                                setBusy(false);
                            }
                        }}
                    >
                        {busy && <LoaderCircle className="spin" size={16} />}{" "}
                        {action}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
