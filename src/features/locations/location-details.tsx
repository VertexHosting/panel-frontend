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
import { useAuth } from "@/features/auth/session";
import type { LocationOption } from "./location";
import { locationFields } from "./location-fields";
import { LocationTag } from "./location-tag";

export function LocationDetails({ id }: { id: string }) {
    const router = useRouter();
    const { access } = useAuth();
    const canView = hasPermission(access, Permission.LocationsView);
    const canEdit = hasPermission(access, Permission.LocationsUpdate);
    const canDelete = hasPermission(access, Permission.LocationsDelete);
    const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
    const path = "/vnode-locations/" + encodeURIComponent(id);
    const {
        data: location,
        loading,
        error,
        refresh,
    } = useApiData<LocationOption>(canView ? path : null);

    async function deleteLocation() {
        await api(path, "DELETE");
        toast.success("Removed.");
        router.push("/admin/locations");
    }

    if (!canView)
        return (
            <ErrorNotice message="You don’t have permission to view this infrastructure." />
        );

    return (
        <>
            <Link className="back-link" href="/admin/locations">
                <ArrowLeft size={14} /> All locations
            </Link>
            <PageHeader title={location?.label ?? "vNode location details"} />
            {loading && <Skeleton />}
            {error && <ErrorNotice message={error} retry={refresh} />}
            {location && !error && (
                <>
                    <div className="detail-summary">
                        <Badge>
                            {location.is_public
                                ? "Public location"
                                : "Private location"}
                        </Badge>
                        {!location.accepts_deployments && (
                            <Badge warning>Deployments paused</Badge>
                        )}
                        <span className="muted">
                            Created {formatDate(location.created_at)}
                        </span>
                    </div>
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
                        <LocationProperties location={location} />
                    </section>
                    {canDelete && (
                        <section className="content-section danger-section">
                            <h2>Delete location</h2>
                            <p className="muted">
                                Only locations without assigned vNodes can be
                                deleted.
                            </p>
                            <Button
                                className="danger"
                                onClick={() => setDialog("delete")}
                            >
                                Delete location
                            </Button>
                        </section>
                    )}
                </>
            )}
            <AnimatePresence propagate>
                {dialog === "edit" && location && (
                    <ResourceForm
                        key="edit"
                        title="Edit details"
                        path={path}
                        method="PATCH"
                        fields={locationFields}
                        initial={location}
                        onClose={() => setDialog(null)}
                        onSaved={refresh}
                    />
                )}
                {dialog === "delete" && (
                    <Confirm
                        key="delete"
                        title="Delete location?"
                        description="This action cannot be undone."
                        action="Delete location"
                        onConfirm={deleteLocation}
                        onClose={() => setDialog(null)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function LocationProperties({ location }: { location: LocationOption }) {
    const details = [
        ["Name", location.label],
        ["Description", location.description || "No description"],
        [
            "New deployments",
            location.accepts_deployments ? "Allowed" : "Paused",
        ],
        ["City", location.city],
        ["Region", location.region],
        ["Country", location.country_code],
        ["Time zone", location.timezone],
        [
            "Coordinates",
            location.latitude != null && location.longitude != null
                ? location.latitude + ", " + location.longitude
                : null,
        ],
        ["Provider", location.provider],
        ["Datacenter", location.datacenter],
        ["Display order", location.position],

        ["Short name", location.slug],
        ["Color", <LocationTag key="color" location={location} />],
    ] as const;

    return (
        <dl className="details-grid">
            {details.map(
                ([name, value]) =>
                    value != null && (
                        <div key={name}>
                            <dt>{name}</dt>
                            <dd>{value}</dd>
                        </div>
                    ),
            )}
        </dl>
    );
}
