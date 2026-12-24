"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { formatDate } from "@/lib/format-date";
import { useApiData } from "@/lib/use-api-data";
import { Badge, ErrorNotice, Skeleton } from "@/components/feedback";
import { Confirm } from "@/components/dialogs";
import { PageHeader } from "@/components/page-header";
import { ResourceForm } from "@/components/forms/resource-form";
import { Button } from "@/components/ui/button";
import { LocationTag } from "@/features/locations/location-tag";
import { useAuth } from "@/features/auth/session";
import {
    useLocations,
    type LocationOption,
} from "@/features/locations/location";
import { NodeMonitor } from "./monitor";
import { deploymentPause } from "./vnode";
import { signedOffset } from "./telemetry";
import { connectionFields, detailFields } from "./vnode-fields";
import type { RegisteredVNode } from "./vnode";

type NodeDialog =
    "edit" | "maintenance" | "connection" | "reencrypt" | "remove";

export function VNodeDetails({ id }: { id: string }) {
    const { access } = useAuth();
    const canView = hasPermission(access, Permission.VNodesView);
    const canViewLocations = hasPermission(access, Permission.LocationsView);
    const path = "/vnodes/" + encodeURIComponent(id);
    const detail = useApiData<RegisteredVNode>(canView ? path : null);
    const locations = useLocations(canView && canViewLocations);

    function refresh() {
        void detail.refresh();
        void locations.refresh();
    }

    if (!canView)
        return (
            <ErrorNotice message="You don’t have permission to view this infrastructure." />
        );

    return (
        <>
            <Link className="back-link" href="/admin/vnodes">
                <ArrowLeft size={14} /> All vNodes
            </Link>
            <PageHeader title={detail.data?.label ?? "vNode details"} />
            {locations.error && (
                <ErrorNotice
                    message={
                        "Location options could not be loaded: " +
                        locations.error
                    }
                    retry={locations.refresh}
                />
            )}
            {detail.loading && <Skeleton />}
            {detail.error && (
                <ErrorNotice message={detail.error} retry={detail.refresh} />
            )}
            {detail.data && !detail.error && (
                <NodeSettings
                    node={detail.data}
                    path={path}
                    locations={
                        canViewLocations
                            ? (locations.data?.locations ?? [])
                            : undefined
                    }
                    refresh={refresh}
                />
            )}
        </>
    );
}

function NodeSettings({
    node,
    path,
    locations,
    refresh,
}: {
    node: RegisteredVNode;
    path: string;
    locations?: LocationOption[];
    refresh: () => void;
}) {
    const router = useRouter();
    const { access } = useAuth();
    const canEdit = hasPermission(access, Permission.VNodesUpdate);
    const canRemove = hasPermission(access, Permission.VNodesDelete);
    const canChangeEndpoint = hasPermission(
        access,
        Permission.VNodesUpdateEndpoint,
    );
    const canRotateCredentials = hasPermission(
        access,
        Permission.VNodesRotateCredentials,
    );
    const canSetMaintenance = hasPermission(
        access,
        Permission.VNodesSetMaintenance,
    );
    const [dialog, setDialog] = useState<NodeDialog | null>(null);
    const location = locations?.find(
        (location) => location.id === node.location_id,
    );
    const paused = deploymentPause(node);
    const maintenanceAction = node.maintenance_mode
        ? "End maintenance"
        : "Enable maintenance";

    function close() {
        setDialog(null);
    }

    async function toggleMaintenance() {
        await api(path + "/maintenance", "PUT", {
            maintenance_mode: !node.maintenance_mode,
        });
        refresh();
        toast.success("Maintenance updated.");
    }

    async function reencryptKey() {
        await api(path + "/credentials/rewrap", "POST", {});
        toast.success("API key re-encrypted.");
    }

    async function removeRegistration() {
        await api(path, "DELETE");
        toast.success("Removed.");
        router.push("/admin/vnodes");
    }

    return (
        <>
            <div className="detail-summary">
                {paused && <Badge warning>{paused}</Badge>}
                <span className="muted">
                    Created {formatDate(node.created_at)}
                </span>
            </div>
            <NodeMonitor
                key={node.id + node.updated_at}
                paused={paused}
                id={node.id}
                label={node.label}
            />
            <section className="content-section">
                <div className="section-heading">
                    <h2>Details</h2>
                    {canEdit && (
                        <Button
                            className="secondary"
                            onClick={() => setDialog("edit")}
                        >
                            Edit details
                        </Button>
                    )}
                </div>
                <dl className="details-grid">
                    <div>
                        <dt>Name</dt>
                        <dd>{node.label}</dd>
                    </div>
                    <div>
                        <dt>Description</dt>
                        <dd>{node.description || "No description"}</dd>
                    </div>
                    <div>
                        <dt>New deployments</dt>
                        <dd>
                            {node.accepts_deployments
                                ? (paused ?? "Allowed")
                                : "Paused"}
                        </dd>
                    </div>
                    <div>
                        <dt>Location</dt>
                        <dd>
                            {locations ? (
                                <LocationTag location={location} />
                            ) : (
                                "Location details unavailable"
                            )}
                        </dd>
                    </div>
                    <div>
                        <dt>Load offset</dt>
                        <dd>{signedOffset(node.load_offset)}</dd>
                    </div>
                    <div>
                        <dt>API endpoint</dt>
                        <dd>{node.endpoint}</dd>
                    </div>
                </dl>
            </section>
            <section className="content-section">
                <div className="section-heading">
                    <div>
                        <h2>Availability</h2>
                        <p className="muted">
                            Monitoring continues during maintenance.
                        </p>
                    </div>
                    {canSetMaintenance && (
                        <Button
                            className="secondary"
                            onClick={() => setDialog("maintenance")}
                        >
                            {maintenanceAction}
                        </Button>
                    )}
                </div>
            </section>
            {(canChangeEndpoint || canRotateCredentials) && (
                <section className="content-section">
                    <h2>Connection and credentials</h2>
                    <div className="connection-settings">
                        {/* Changing the endpoint also requires a replacement key. */}
                        {canRotateCredentials && (
                            <ConnectionSettings
                                endpoint={node.endpoint}
                                edit={() => setDialog("connection")}
                                reencrypt={() => setDialog("reencrypt")}
                            />
                        )}
                    </div>
                </section>
            )}
            {canRemove && (
                <section className="content-section danger-section">
                    <h2>Remove registration</h2>
                    <p className="muted">
                        Removes this vNode from the panel. The remote vNode is
                        not deleted.
                    </p>
                    <Button
                        className="danger"
                        onClick={() => setDialog("remove")}
                    >
                        Remove registration
                    </Button>
                </section>
            )}
            <AnimatePresence propagate>
                {dialog === "edit" && (
                    <ResourceForm
                        key="edit"
                        title="Edit details"
                        path={path}
                        method="PATCH"
                        fields={detailFields(locations)}
                        initial={node}
                        onClose={close}
                        onSaved={refresh}
                    />
                )}
                {dialog === "connection" && (
                    <ResourceForm
                        key="connection"
                        title="Edit connection"
                        path={
                            path +
                            (canChangeEndpoint ? "/endpoint" : "/credentials")
                        }
                        method="PUT"
                        confirmation={node.label}
                        fields={connectionFields(canChangeEndpoint)}
                        initial={{ endpoint: node.endpoint }}
                        onClose={close}
                        onSaved={refresh}
                    />
                )}
                {dialog === "maintenance" && (
                    <Confirm
                        key="maintenance"
                        title={maintenanceAction + "?"}
                        description={
                            node.maintenance_mode
                                ? "Customers will regain access to their instances."
                                : "This pauses customer access and new instance creation. Running guests keep running."
                        }
                        action={maintenanceAction}
                        onConfirm={toggleMaintenance}
                        onClose={close}
                    />
                )}
                {dialog === "reencrypt" && (
                    <Confirm
                        key="reencrypt"
                        title="Re-encrypt API key?"
                        description="Re-encrypt this vNode’s credential with the current server encryption key."
                        action="Re-encrypt key"
                        onConfirm={reencryptKey}
                        onClose={close}
                    />
                )}
                {dialog === "remove" && (
                    <Confirm
                        key="remove"
                        title="Remove vNode registration?"
                        description="This action cannot be undone."
                        action="Remove registration"
                        onConfirm={removeRegistration}
                        onClose={close}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function ConnectionSettings({
    endpoint,
    edit,
    reencrypt,
}: {
    endpoint: string;
    edit: () => void;
    reencrypt: () => void;
}) {
    return (
        <>
            <div className="connection-setting">
                <div>
                    <h3>Connection</h3>
                    <p className="connection-endpoint">{endpoint}</p>
                    <p className="muted">
                        Update the API key or change the endpoint and key
                        together. Credentials are encrypted and never displayed.
                    </p>
                </div>
                <Button className="secondary" onClick={edit}>
                    Edit connection
                </Button>
            </div>
            <details className="connection-advanced">
                <summary>Advanced</summary>
                <div className="connection-setting">
                    <div>
                        <h3>Encryption</h3>
                        <p className="muted">
                            Re-encrypt the stored credential after rotating the
                            server encryption key.
                        </p>
                    </div>
                    <Button className="secondary" onClick={reencrypt}>
                        Re-encrypt key
                    </Button>
                </div>
            </details>
        </>
    );
}
