"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { MapPin, Plus } from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Empty, ErrorNotice, Skeleton } from "@/components/feedback";
import { ResourceForm } from "@/components/forms/resource-form";
import {
    NoSearchResults,
    ResourcePagination,
    ResourceRow,
    ResourceSearch,
} from "@/components/resource-list";
import { useAuth } from "@/features/auth/session";
import { locationPause, type LocationOption } from "./location";
import { locationFields } from "./location-fields";

const endpoint = "/vnode-locations";
type LocationPage = { locations: LocationOption[]; next_cursor: string | null };

export function LocationList() {
    const { access } = useAuth();
    const canView = hasPermission(access, Permission.LocationsView);
    const canCreate = hasPermission(access, Permission.LocationsCreate);
    const [creating, setCreating] = useState(false);
    const [search, setSearch] = useState("");
    const [cursors, setCursors] = useState<string[]>([]);

    const query = new URLSearchParams({ limit: "50" });
    const cursor = cursors.at(-1);
    if (cursor) query.set("before", cursor);
    const list = useApiData<LocationPage>(
        canView ? endpoint + "?" + query : null,
    );

    if (!canView)
        return (
            <ErrorNotice message="You don’t have permission to view this infrastructure." />
        );

    const locations = list.data?.locations ?? [];
    const term = search.trim().toLowerCase();
    const matches = locations.filter((location) => {
        const values = [
            location.label,
            location.slug,
            location.city,
            location.country_code,
            location.region,
            location.provider,
            location.datacenter,
        ];
        return values.join(" ").toLowerCase().includes(term);
    });

    return (
        <>
            <PageHeader
                title="vNode locations"
                actions={
                    canCreate && (
                        <Button onClick={() => setCreating(true)}>
                            <Plus size={16} /> New vNode location
                        </Button>
                    )
                }
            />
            {list.loading && <Skeleton />}
            {list.error && (
                <ErrorNotice message={list.error} retry={list.refresh} />
            )}
            {list.data && !list.error && (
                <>
                    <div className="list-toolbar">
                        <ResourceSearch
                            value={search}
                            onChange={setSearch}
                            placeholder="Name, city, country code…"
                        />
                        <span className="muted">{locations.length} loaded</span>
                    </div>
                    {!locations.length ? (
                        <Empty
                            title="No locations yet"
                            description="Add your first location to organize infrastructure."
                            action={
                                canCreate && (
                                    <Button
                                        className="secondary"
                                        onClick={() => setCreating(true)}
                                    >
                                        New vNode location
                                    </Button>
                                )
                            }
                        />
                    ) : (
                        <div className="resource-list">
                            {!matches.length && (
                                <NoSearchResults clear={() => setSearch("")} />
                            )}
                            {matches.map((location) => (
                                <ResourceRow
                                    key={location.id}
                                    href={"/admin/locations/" + location.id}
                                    icon={<MapPin size={19} />}
                                    color={
                                        location.color_hex
                                            ? "#" +
                                              location.color_hex.replace(
                                                  /^#/,
                                                  "",
                                              )
                                            : undefined
                                    }
                                    title={location.label}
                                    summary={locationSummary(location)}
                                />
                            ))}
                        </div>
                    )}
                    <ResourcePagination
                        cursors={cursors}
                        setCursors={setCursors}
                        next={list.data.next_cursor}
                    />
                </>
            )}
            <AnimatePresence propagate>
                {creating && (
                    <ResourceForm
                        icon={MapPin}
                        title="New vNode location"
                        path={endpoint}
                        initial={{
                            is_public: false,
                            accepts_deployments: true,
                            position: 0,
                        }}
                        fields={locationFields}
                        onClose={() => setCreating(false)}
                        onSaved={list.refresh}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

function locationSummary(location: LocationOption) {
    const place = [location.city, location.region, location.country_code]
        .filter(Boolean)
        .join(", ");
    return [
        location.is_public ? "Public" : "Private",
        locationPause(location),
        place || location.slug,
    ]
        .filter(Boolean)
        .join(" · ");
}
