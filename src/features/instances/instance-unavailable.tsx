"use client";

import Link from "next/link";
import {
    ArrowLeft,
    ArrowLeftRight,
    LockKeyhole,
    RefreshCw,
    ServerCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function InstanceUnavailable({
    refreshSeconds,
    suspended = false,
    refreshing,
    refresh,
    back,
    adminLink,
}: {
    refreshSeconds: number;
    suspended?: boolean;
    refreshing: boolean;
    refresh: () => Promise<void>;
    back: string;
    adminLink?: string;
}) {
    const Icon = suspended ? LockKeyhole : ServerCog;
    const Heading = suspended ? "h1" : "h2";
    return (
        <section
            data-vp={suspended ? "instance-suspended" : "instance-maintenance"}
            className="guest-card instance-maintenance"
            aria-labelledby="availability-title"
        >
            <div className="maintenance-icon" aria-hidden="true">
                <Icon size={32} strokeWidth={1.6} />
            </div>
            <div role="status">
                <Heading id="availability-title">
                    {suspended
                        ? "Instance suspended"
                        : "Host maintenance in progress"}
                </Heading>
                <p>
                    {suspended
                        ? "Contact your panel administrator to restore access. This page will reopen automatically."
                        : `Instance controls are temporarily unavailable. This page checks every ${refreshSeconds} seconds and reopens automatically when maintenance ends.`}
                </p>
            </div>
            <div className="maintenance-actions">
                <Button
                    onClick={refresh}
                    disabled={refreshing}
                    aria-busy={refreshing}
                >
                    <RefreshCw className={refreshing ? "spin" : ""} />
                    Check again
                </Button>
                <Link className="button secondary" href={back}>
                    <ArrowLeft size={16} />
                    {back === "/"
                        ? "Back to overview"
                        : back === "/admin/instances"
                          ? "Back to instances"
                          : "Back to workspace"}
                </Link>
            </div>
            {adminLink && (
                <Link className="instance-view-link" href={adminLink}>
                    <ArrowLeftRight size={14} /> View as admin
                </Link>
            )}
        </section>
    );
}
