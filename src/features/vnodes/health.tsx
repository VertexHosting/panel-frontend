"use client";

import { hasPermission, Permission } from "@/lib/permissions";
import { useAuth } from "@/features/auth/session";
import {
    sampleTime,
    signedOffset,
    type Health,
    type NodeSummary,
} from "./telemetry";
import { deploymentPause } from "./vnode";
import "./monitor.css";

const states = {
    online: "Online",
    offline: "Offline",
    unauthorized: "Key rejected",
    degraded: "Degraded",
    stale: "Stale",
};
const reasons: Record<string, string> = {
    dns: "DNS resolution failed",
    address: "Address blocked by endpoint policy",
    connection: "Connection or TLS failed",
    timeout: "Request timed out",
    unauthorized: "API key rejected",
    endpoint: "Check API path or proxy",
    unavailable: "Service unavailable",
    invalid_response: "Unexpected response",
};

export function NodeStatus({ node }: { node: NodeSummary }) {
    const { access } = useAuth();
    const { health, load_score, placement_score } = node;
    const status = health?.status;
    return (
        <span className="node-statuses">
            {hasPermission(access, Permission.VNodesReport) &&
                load_score != null && (
                    <span className="node-load-summary">
                        <span>
                            {placement_score == null ? "Raw load" : "Load"}{" "}
                            {placement_score ?? load_score}/100
                        </span>
                        {node.load_offset !== 0 && placement_score != null && (
                            <span>
                                Raw {load_score} · Offset{" "}
                                {signedOffset(node.load_offset)}
                            </span>
                        )}
                    </span>
                )}
            {hasPermission(access, Permission.VNodesHealth) && (
                <span
                    className="node-state"
                    data-status={status}
                    title={
                        health
                            ? "Checked " + sampleTime(health.checked_at)
                            : "Waiting for a health check"
                    }
                >
                    {status ? states[status] : "Pending"}
                </span>
            )}
            {deploymentPause(node) && (
                <span className="node-state" data-status="maintenance">
                    {deploymentPause(node)}
                </span>
            )}
        </span>
    );
}

export function HealthChecks({ health }: { health: Health }) {
    const response = (error: string | null, ms: number | null) =>
        error
            ? (reasons[error] ?? "Unavailable")
            : ms == null
              ? "—"
              : ms + " ms";
    return (
        <>
            <div className="node-checks">
                <div>
                    <span className="node-state" data-status={health.status}>
                        {states[health.status]}
                    </span>
                    <small>Checked {sampleTime(health.checked_at)}</small>
                </div>
                <div>
                    <small>HTTP ping</small>
                    <strong>
                        {response(health.ping_error, health.ping_ms)}
                    </strong>
                </div>
                <div>
                    <small>Authenticated API</small>
                    <strong>{response(health.api_error, health.api_ms)}</strong>
                </div>
                <div>
                    <small>Incus inventory</small>
                    <strong>
                        {health.api_error
                            ? "—"
                            : health.inventory_available
                              ? "Available"
                              : "Unavailable"}
                    </strong>
                </div>
                <div>
                    <small>Storage pool</small>
                    <strong>
                        {health.api_error
                            ? "—"
                            : health.storage_available
                              ? "Available"
                              : "Unavailable"}
                    </strong>
                </div>
            </div>
            {health.status === "stale" && (
                <p className="node-caution">
                    Sample time differs by over 90 seconds. Check the node clock
                    and sampling interval.
                </p>
            )}
            {health.status === "unauthorized" && (
                <p className="node-caution">
                    Check the API key in Connection and credentials.
                </p>
            )}
        </>
    );
}
