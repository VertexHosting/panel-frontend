"use client";

import { useState } from "react";
import { AnimatePresence } from "motion/react";
import { Plus, Server } from "lucide-react";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { usePolling } from "@/lib/use-polled-api-data";
import { Button } from "@/components/ui/button";
import {
    NativeSelect,
    NativeSelectOption,
} from "@/components/ui/native-select";
import { PageHeader } from "@/components/page-header";
import { Empty, ErrorNotice, Skeleton } from "@/components/feedback";
import { ResourceForm } from "@/components/forms/resource-form";
import {
    NoSearchResults,
    ResourcePagination,
    ResourceRow,
    ResourceSearch,
} from "@/components/resource-list";
import { LocationTag } from "@/features/locations/location-tag";
import { useAuth } from "@/features/auth/session";
import { useLocations } from "@/features/locations/location";
import { NodeStatus } from "./health";
import { locationLabel, registrationFields } from "./vnode-fields";
import type { RegisteredVNode } from "./vnode";

const endpoint = "/vnodes";
type VNodePage = { vnodes: RegisteredVNode[]; next_cursor: string | null };

export function VNodeList() {
    const { access } = useAuth();
    const canView = hasPermission(access, Permission.VNodesView);
    const canRegister = hasPermission(access, Permission.VNodesCreate);
    const canMonitor =
        hasPermission(access, Permission.VNodesHealth) ||
        hasPermission(access, Permission.VNodesReport);
    const canViewLocations = hasPermission(access, Permission.LocationsView);
    const [registering, setRegistering] = useState(false);
    const [maintenance, setMaintenance] = useState("");
    const [locationId, setLocationId] = useState("");
    const [search, setSearch] = useState("");
    const [cursors, setCursors] = useState<string[]>([]);

    // State and location filter the API query. Text search only filters the loaded page.
    const query = new URLSearchParams({ limit: "50" });
    const cursor = cursors.at(-1);
    if (cursor) query.set("before", cursor);
    if (maintenance) query.set("maintenance_mode", maintenance);
    if (locationId) query.set("location_id", locationId);

    const list = useApiData<VNodePage>(canView ? endpoint + "?" + query : null);
    usePolling(
        canView && canMonitor && !list.loading && !list.refreshing,
        30000,
        list.refresh,
    );
    const locations = useLocations(canView && canViewLocations);

    function refresh() {
        void list.refresh();
        void locations.refresh();
    }

    function clearFilters() {
        setMaintenance("");
        setLocationId("");
        setCursors([]);
    }

    if (!canView)
        return (
            <ErrorNotice message="You don’t have permission to view this infrastructure." />
        );

    const options = canViewLocations
        ? (locations.data?.locations ?? [])
        : undefined;
    const nodes = list.data?.vnodes ?? [];
    const term = search.trim().toLowerCase();
    const matches = nodes.filter((node) =>
        (node.label + " " + node.endpoint).toLowerCase().includes(term),
    );

    function registerButton(secondary = false) {
        if (!canRegister) return null;
        return (
            <Button
                className={secondary ? "secondary" : undefined}
                disabled={canViewLocations && locations.loading}
                onClick={() => setRegistering(true)}
            >
                {!secondary && <Plus size={16} />} Register vNode
            </Button>
        );
    }

    function results() {
        if (list.loading) return <Skeleton />;
        if (list.error)
            return <ErrorNotice message={list.error} retry={list.refresh} />;
        if (!list.data) return null;
        return (
            <>
                <div className="list-toolbar">
                    <ResourceSearch
                        value={search}
                        onChange={setSearch}
                        placeholder="Search this page…"
                    />
                    <div className="list-filters">
                        <NativeSelect
                            aria-label="Filter maintenance"
                            value={maintenance}
                            onChange={(event) => {
                                setMaintenance(event.target.value);
                                setCursors([]);
                            }}
                        >
                            <NativeSelectOption value="">
                                All states
                            </NativeSelectOption>
                            <NativeSelectOption value="false">
                                Registered
                            </NativeSelectOption>
                            <NativeSelectOption value="true">
                                Maintenance
                            </NativeSelectOption>
                        </NativeSelect>
                        {options && (
                            <NativeSelect
                                aria-label="Filter location"
                                value={locationId}
                                onChange={(event) => {
                                    setLocationId(event.target.value);
                                    setCursors([]);
                                }}
                            >
                                <NativeSelectOption value="">
                                    All locations
                                </NativeSelectOption>
                                {options.map((location) => (
                                    <NativeSelectOption
                                        key={location.id}
                                        value={location.id}
                                    >
                                        {locationLabel(location)}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        )}
                    </div>
                    <span className="muted">{nodes.length} loaded</span>
                </div>
                {rows()}
                <ResourcePagination
                    cursors={cursors}
                    setCursors={setCursors}
                    next={list.data.next_cursor}
                />
            </>
        );
    }

    function rows() {
        if (!nodes.length && (maintenance || locationId)) {
            return (
                <Empty
                    showIcon={false}
                    title="No vNodes match these filters"
                    description="Try a different state or location."
                    action={
                        <Button className="secondary" onClick={clearFilters}>
                            Clear filters
                        </Button>
                    }
                />
            );
        }

        if (!nodes.length) {
            return (
                <Empty
                    showIcon={false}
                    title="No vNodes registered"
                    description="Create a location, then register a vNode to get started."
                    action={registerButton(true)}
                />
            );
        }

        return (
            <div className="resource-list">
                {!matches.length && (
                    <NoSearchResults
                        showIcon={false}
                        clear={() => setSearch("")}
                    />
                )}
                {matches.map((node) => (
                    <ResourceRow
                        key={node.id}
                        href={"/admin/vnodes/" + node.id}
                        icon={<Server size={19} />}
                        title={node.label}
                        summary={node.endpoint}
                    >
                        <LocationTag
                            location={options?.find(
                                (location) => location.id === node.location_id,
                            )}
                        />
                        <NodeStatus node={node} />
                    </ResourceRow>
                ))}
            </div>
        );
    }

    return (
        <>
            <PageHeader title="vNodes" actions={registerButton()} />
            {locations.error && (
                <ErrorNotice
                    message={
                        "Location options could not be loaded: " +
                        locations.error
                    }
                    retry={locations.refresh}
                />
            )}
            {results()}
            <AnimatePresence propagate>
                {registering && (
                    <ResourceForm
                        icon={Server}
                        title="Register vNode"
                        path={endpoint}
                        initial={{ load_offset: 0, accepts_deployments: true }}
                        fields={registrationFields(options)}
                        onClose={() => setRegistering(false)}
                        onSaved={refresh}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
