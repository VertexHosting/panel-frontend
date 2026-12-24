"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePresence } from "motion/react";
import { X, LoaderCircle, type LucideIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
    Dialog as DialogRoot,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
    AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { ErrorNotice } from "./feedback";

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
