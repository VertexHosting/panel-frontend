"use client";

import type { ReactNode } from "react";
import { Inbox, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge as ShadcnBadge } from "@/components/ui/badge";
import { Skeleton as ShadcnSkeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";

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
