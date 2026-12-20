"use client";
import { AnimatePresence } from "motion/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    NativeSelect,
    NativeSelectOption,
} from "@/components/ui/native-select";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { useState } from "react";
import {
    Plus,
    Search,
    Server,
    MapPin,
    ArrowUpRight,
    ArrowLeft,
} from "lucide-react";
import {
    locationPause,
    useLocations,
    type LocationOption as Location,
} from "@/lib/locations";
import { api, deploymentPause } from "@/lib/api";
import { useAuth, allowed } from "@/lib/auth";
import { NodeMonitor, NodeStatus } from "./node-monitor";
import {
    type NodeSummary,
    signedOffset,
    usePolling,
} from "@/lib/node-telemetry";
import { date, useData } from "@/lib/data";
import {
    PageHeader,
    Badge,
    Empty,
    Skeleton,
    ErrorNotice,
    Confirm,
} from "./common";
import { ResourceForm, type Field } from "./resource-form";
type VNode = NodeSummary & {
    id: string;
    label: string;
    description: string | null;
    endpoint: string;
    location_id: string;
    created_at: string;
    updated_at: string;
};
function LocationTag({
    location,
}: {
    location?: { label: string; color_hex: string | null };
}) {
    if (!location) return null;
    const hex = location.color_hex?.replace(/^#/, "");
    const color = hex && /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : "#8291e5";
    return (
        <span className="location-tag">
            <span style={{ backgroundColor: color }} aria-hidden="true" />
            {location.label}
        </span>
    );
}
function locationSummary(location: Location) {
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

function LocationDetails({ location }: { location: Location }) {
    const details = [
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
    ];
    return details.map(
        ([name, value]) =>
            value != null && (
                <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                </div>
            ),
    );
}

export function Inventory({ kind }: { kind: "vnodes" | "locations" }) {
    const isNode = kind === "vnodes";
    const { access } = useAuth();
    const can = (bit: number) => allowed(access, bit);
    const base = isNode ? 80 : 64;
    const path = usePathname();
    const router = useRouter();
    const id = path.split("/")[3];
    const endpoint = isNode ? "/vnodes" : "/vnode-locations";
    const [cursors, setCursors] = useState<string[]>([""]);
    const cursor = cursors[cursors.length - 1];
    const [maintenance, setMaintenance] = useState("");
    const [locationFilter, setLocationFilter] = useState("");
    const [search, setSearch] = useState("");
    const [form, setForm] = useState<{
        title: string;
        path: string;
        method?: string;
        confirmation?: string;
        fields: Field[];
        initial?: Record<string, unknown>;
    } | null>(null);
    const [confirm, setConfirm] = useState<{
        title: string;
        description: string;
        action: string;
        run: () => Promise<void>;
    } | null>(null);
    const list = useData<{
        vnodes?: VNode[];
        locations?: Location[];
        next_cursor: string | null;
    }>(
        can(base) && !id
            ? `${endpoint}?limit=50${cursor ? `&before=${cursor}` : ""}${isNode && maintenance ? `&maintenance_mode=${maintenance}` : ""}${isNode && locationFilter ? `&location_id=${locationFilter}` : ""}`
            : null,
    );
    usePolling(
        isNode &&
            !id &&
            can(80) &&
            (can(87) || can(88)) &&
            !list.loading &&
            !list.refreshing,
        30000,
        list.refresh,
    );
    const detail = useData<VNode | Location>(
        can(base) && id ? `${endpoint}/${id}` : null,
    );
    const locations = useLocations(can(64));
    const refresh = () => {
        void list.refresh();
        void detail.refresh();
        void locations.refresh();
    };
    const nameField: Field = {
        key: "label",
        label: "Name",
        required: true,
        placeholder: isNode ? "Frankfurt 01" : "Frankfurt, Germany",
    };
    const description: Field = {
        key: "description",
        label: "Description",
        type: "textarea",
        placeholder: isNode
            ? "High-memory host for background workers"
            : "Central Europe · Frankfurt region",
    };
    const locationField: Field = {
        key: "location_id",
        label: "Location",
        placeholder: can(64) ? "Choose a location" : "Location ID",
        required: true,
        options: can(64)
            ? (locations.data?.locations ?? []).map((location) => ({
                  value: location.id,
                  label: `${location.label} (${location.slug})`,
              }))
            : undefined,
    };
    const deployments: Field = {
        key: "accepts_deployments",
        label: "Accept new deployments",
        type: "checkbox",
        hint: isNode
            ? "Requires an open location. Existing instances keep running."
            : "Turn off to pause new instances on every vNode here.",
    };
    const geography = "Geography";
    const internal = "Internal details";
    const locationFields: Field[] = [
        nameField,
        {
            key: "slug",
            label: "Short name",
            placeholder: "de-fra",
            required: true,
            hint: "Lowercase letters, numbers and hyphens.",
        },
        deployments,
        {
            key: "is_public",
            label: "List publicly",
            type: "checkbox",
            hint: "Shares both names, geography, coordinates and availability with anyone.",
        },
        {
            key: "country_code",
            label: "Country code",
            placeholder: "DE",
            maxLength: 2,
            group: geography,
        },
        {
            key: "city",
            label: "City",
            placeholder: "Frankfurt",
            group: geography,
        },
        {
            key: "region",
            label: "Region",
            placeholder: "Hesse",
            group: geography,
        },
        {
            key: "timezone",
            label: "Time zone",
            placeholder: "Europe/Berlin",
            group: geography,
        },
        {
            key: "latitude",
            label: "Latitude",
            type: "number",
            min: -90,
            max: 90,
            step: "any",
            placeholder: "50.1109",
            group: geography,
        },
        {
            key: "longitude",
            label: "Longitude",
            type: "number",
            min: -180,
            max: 180,
            step: "any",
            placeholder: "8.6821",
            group: geography,
        },
        {
            key: "position",
            label: "Display order",
            type: "number",
            min: 0,
            max: 2147483647,
            required: true,
            hint: "Lower numbers appear first.",
            group: "Display settings",
        },
        {
            key: "color_hex",
            label: "Color",
            type: "color",
            group: "Display settings",
        },
        {
            key: "provider",
            label: "Provider",
            placeholder: "Hosting provider",
            group: internal,
        },
        {
            key: "datacenter",
            label: "Datacenter",
            placeholder: "FRA-01",
            group: internal,
        },
        { ...description, group: internal },
    ];
    const offsetField: Field = {
        key: "load_offset",
        label: "Load offset",
        type: "load-offset",
    };
    const metadata: Field[] = isNode
        ? [nameField, locationField, deployments, offsetField, description]
        : locationFields;
    const credential: Field = {
        key: "api_token",
        label: "API key",
        placeholder: "Paste the vNode API key",
        required: true,
        type: "password",
    };
    const newResource = () =>
        setForm({
            title: isNode ? "Register vNode" : "New vNode location",
            path: endpoint,
            initial: isNode
                ? { load_offset: 0, accepts_deployments: true }
                : { is_public: false, accepts_deployments: true, position: 0 },
            fields: isNode
                ? [
                      nameField,
                      locationField,
                      {
                          key: "endpoint",
                          label: "API endpoint",
                          placeholder: "https://fra-01.example.com",
                          required: true,
                      },
                      credential,
                      deployments,
                      offsetField,
                      description,
                  ]
                : locationFields,
        });
    const entity = detail.data;
    const items = list.data?.[isNode ? "vnodes" : "locations"] ?? [];
    const matches = items.filter((item) => {
        const values =
            "slug" in item
                ? [
                      item.label,
                      item.slug,
                      item.city,
                      item.country_code,
                      item.region,
                      item.provider,
                      item.datacenter,
                  ]
                : [item.label, item.endpoint];
        return values
            .join(" ")
            .toLowerCase()
            .includes(search.trim().toLowerCase());
    });
    if (!can(base))
        return (
            <ErrorNotice message="You don’t have permission to view this infrastructure." />
        );
    return (
        <>
            {id && (
                <Link className="back-link" href={`/admin/${kind}`}>
                    <ArrowLeft size={14} />
                    All {isNode ? "vNodes" : "locations"}
                </Link>
            )}
            <PageHeader
                title={
                    id
                        ? (entity?.label ??
                          (isNode ? "vNode details" : "vNode location details"))
                        : isNode
                          ? "vNodes"
                          : "vNode locations"
                }
                actions={
                    !id && can(base + 1) ? (
                        <Button
                            disabled={isNode && can(64) && locations.loading}
                            onClick={newResource}
                        >
                            <Plus size={16} />
                            {isNode ? "Register vNode" : "New vNode location"}
                        </Button>
                    ) : undefined
                }
            />
            {locations.error && (
                <ErrorNotice
                    message={`Location options could not be loaded: ${locations.error}`}
                    retry={locations.refresh}
                />
            )}
            {(id ? detail.loading : list.loading) ? (
                <Skeleton />
            ) : (id ? detail.error : list.error) ? (
                <ErrorNotice
                    message={id ? detail.error : list.error}
                    retry={id ? detail.refresh : list.refresh}
                />
            ) : id && entity ? (
                <>
                    <div className="detail-summary">
                        {"slug" in entity ? (
                            <>
                                <Badge>
                                    {entity.is_public
                                        ? "Public location"
                                        : "Private location"}
                                </Badge>
                                {!entity.accepts_deployments && (
                                    <Badge warning>Deployments paused</Badge>
                                )}
                            </>
                        ) : (
                            deploymentPause(entity) && (
                                <Badge warning>{deploymentPause(entity)}</Badge>
                            )
                        )}
                        <span className="muted">
                            Created {date(entity.created_at)}
                        </span>
                    </div>
                    {isNode && (
                        <NodeMonitor
                            key={id + (entity as VNode).updated_at}
                            paused={deploymentPause(entity as VNode)}
                            id={id}
                        />
                    )}
                    <section className="content-section">
                        <div className="section-heading">
                            <h2>Details</h2>
                            {can(base + 2) && (
                                <Button
                                    className="secondary"
                                    onClick={() =>
                                        setForm({
                                            title: "Edit details",
                                            path: `${endpoint}/${id}`,
                                            method: "PATCH",
                                            fields: metadata,
                                            initial: { ...entity },
                                        })
                                    }
                                >
                                    Edit details
                                </Button>
                            )}
                        </div>
                        <dl className="details-grid">
                            <div>
                                <dt>Name</dt>
                                <dd>{entity.label}</dd>
                            </div>
                            <div>
                                <dt>Description</dt>
                                <dd>
                                    {entity.description || "No description"}
                                </dd>
                            </div>
                            <div>
                                <dt>New deployments</dt>
                                <dd>
                                    {!entity.accepts_deployments
                                        ? "Paused"
                                        : "slug" in entity
                                          ? "Allowed"
                                          : (deploymentPause(entity) ??
                                            "Allowed")}
                                </dd>
                            </div>
                            {isNode ? (
                                <>
                                    <div>
                                        <dt>Location</dt>
                                        <dd>
                                            <LocationTag
                                                location={locations.data?.locations.find(
                                                    (location) =>
                                                        location.id ===
                                                        (entity as VNode)
                                                            .location_id,
                                                )}
                                            />
                                            {!can(64) &&
                                                "Location details unavailable"}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Load offset</dt>
                                        <dd>
                                            {signedOffset(
                                                (entity as VNode).load_offset,
                                            )}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>API endpoint</dt>
                                        <dd>{(entity as VNode).endpoint}</dd>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <LocationDetails
                                        location={entity as Location}
                                    />
                                    <div>
                                        <dt>Short name</dt>
                                        <dd>{(entity as Location).slug}</dd>
                                    </div>
                                    <div>
                                        <dt>Color</dt>
                                        <dd>
                                            <LocationTag
                                                location={entity as Location}
                                            />
                                        </dd>
                                    </div>
                                </>
                            )}
                        </dl>
                    </section>
                    {isNode && (
                        <>
                            <section className="content-section">
                                <div className="section-heading">
                                    <div>
                                        <h2>Availability</h2>
                                        <p className="muted">
                                            Monitoring continues during
                                            maintenance.
                                        </p>
                                    </div>
                                    {can(86) && (
                                        <Button
                                            className="secondary"
                                            onClick={() =>
                                                setConfirm({
                                                    title: (entity as VNode)
                                                        .maintenance_mode
                                                        ? "End maintenance?"
                                                        : "Enable maintenance?",
                                                    description: (
                                                        entity as VNode
                                                    ).maintenance_mode
                                                        ? "Customers will regain access to their instances."
                                                        : "This pauses customer access and new instance creation. Running guests keep running.",
                                                    action: (entity as VNode)
                                                        .maintenance_mode
                                                        ? "End maintenance"
                                                        : "Enable maintenance",
                                                    run: async () => {
                                                        await api(
                                                            `${endpoint}/${id}/maintenance`,
                                                            "PUT",
                                                            {
                                                                maintenance_mode:
                                                                    !(
                                                                        entity as VNode
                                                                    )
                                                                        .maintenance_mode,
                                                            },
                                                        );
                                                        refresh();
                                                        toast.success(
                                                            "Maintenance updated.",
                                                        );
                                                    },
                                                })
                                            }
                                        >
                                            {(entity as VNode).maintenance_mode
                                                ? "End maintenance"
                                                : "Enable maintenance"}
                                        </Button>
                                    )}
                                </div>
                            </section>
                            {(can(85) || can(84)) && (
                                <section className="content-section">
                                    <h2>Connection and credentials</h2>
                                    <div className="connection-settings">
                                        {can(85) && (
                                            <div className="connection-setting">
                                                <div>
                                                    <h3>Connection</h3>
                                                    <p className="connection-endpoint">
                                                        {
                                                            (entity as VNode)
                                                                .endpoint
                                                        }
                                                    </p>
                                                    <p className="muted">
                                                        Update the API key or
                                                        change the endpoint and
                                                        key together.
                                                        Credentials are
                                                        encrypted and never
                                                        displayed.
                                                    </p>
                                                </div>
                                                <Button
                                                    className="secondary"
                                                    onClick={() =>
                                                        setForm({
                                                            title: "Edit connection",
                                                            path: `${endpoint}/${id}/${can(84) ? "endpoint" : "credentials"}`,
                                                            confirmation:
                                                                entity.label,
                                                            method: "PUT",
                                                            fields: [
                                                                ...(can(84)
                                                                    ? [
                                                                          {
                                                                              key: "endpoint",
                                                                              label: "API endpoint",
                                                                              required: true,
                                                                          },
                                                                      ]
                                                                    : []),
                                                                credential,
                                                            ],
                                                            initial: {
                                                                endpoint: (
                                                                    entity as VNode
                                                                ).endpoint,
                                                            },
                                                        })
                                                    }
                                                >
                                                    Edit connection
                                                </Button>
                                            </div>
                                        )}
                                        {can(85) && (
                                            <>
                                                <details className="connection-advanced">
                                                    <summary>Advanced</summary>
                                                    <div className="connection-setting">
                                                        <div>
                                                            <h3>Encryption</h3>
                                                            <p className="muted">
                                                                Re-encrypt the
                                                                stored
                                                                credential after
                                                                rotating the
                                                                server
                                                                encryption key.
                                                            </p>
                                                        </div>
                                                        <Button
                                                            className="secondary"
                                                            onClick={() =>
                                                                setConfirm({
                                                                    title: "Re-encrypt API key?",
                                                                    description:
                                                                        "Re-encrypt this vNode’s credential with the current server encryption key.",
                                                                    action: "Re-encrypt key",
                                                                    run: async () => {
                                                                        await api(
                                                                            `${endpoint}/${id}/credentials/rewrap`,
                                                                            "POST",
                                                                            {},
                                                                        );
                                                                        toast.success(
                                                                            "API key re-encrypted.",
                                                                        );
                                                                    },
                                                                })
                                                            }
                                                        >
                                                            Re-encrypt key
                                                        </Button>
                                                    </div>
                                                </details>
                                            </>
                                        )}
                                    </div>
                                </section>
                            )}
                        </>
                    )}
                    {can(base + 3) && (
                        <section className="content-section danger-section">
                            <h2>
                                {isNode
                                    ? "Remove registration"
                                    : "Delete location"}
                            </h2>
                            <p className="muted">
                                {isNode
                                    ? "Removes this vNode from the panel. The remote vNode is not deleted."
                                    : "Only locations without assigned vNodes can be deleted."}
                            </p>
                            <Button
                                className="danger"
                                onClick={() =>
                                    setConfirm({
                                        title: isNode
                                            ? "Remove vNode registration?"
                                            : "Delete location?",
                                        description:
                                            "This action cannot be undone.",
                                        action: isNode
                                            ? "Remove registration"
                                            : "Delete location",
                                        run: async () => {
                                            await api(
                                                `${endpoint}/${id}`,
                                                "DELETE",
                                            );
                                            toast.success("Removed.");
                                            router.push(`/admin/${kind}`);
                                        },
                                    })
                                }
                            >
                                {" "}
                                {isNode
                                    ? "Remove registration"
                                    : "Delete location"}
                            </Button>
                        </section>
                    )}
                </>
            ) : (
                <>
                    <div className="list-toolbar">
                        <Label className="search-input">
                            <Search size={16} />
                            <Input
                                aria-label="Search loaded records"
                                placeholder={
                                    isNode
                                        ? "Search this page…"
                                        : "Name, city, country code…"
                                }
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                            />
                        </Label>
                        {isNode && (
                            <div className="list-filters">
                                <NativeSelect
                                    aria-label="Filter maintenance"
                                    value={maintenance}
                                    onChange={(event) => {
                                        setMaintenance(event.target.value);
                                        setCursors([""]);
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
                                {can(64) && (
                                    <NativeSelect
                                        aria-label="Filter location"
                                        value={locationFilter}
                                        onChange={(event) => {
                                            setLocationFilter(
                                                event.target.value,
                                            );
                                            setCursors([""]);
                                        }}
                                    >
                                        <NativeSelectOption value="">
                                            All locations
                                        </NativeSelectOption>
                                        {locations.data?.locations.map(
                                            (location) => (
                                                <NativeSelectOption
                                                    key={location.id}
                                                    value={location.id}
                                                >
                                                    {`${location.label} (${location.slug})`}
                                                </NativeSelectOption>
                                            ),
                                        )}
                                    </NativeSelect>
                                )}
                            </div>
                        )}
                        <span className="muted">{items.length} loaded</span>
                    </div>
                    {items.length === 0 ? (
                        <Empty
                            showIcon={!isNode}
                            title={
                                isNode && (maintenance || locationFilter)
                                    ? "No vNodes match these filters"
                                    : isNode
                                      ? "No vNodes registered"
                                      : "No locations yet"
                            }
                            description={
                                isNode && (maintenance || locationFilter)
                                    ? "Try a different state or location."
                                    : isNode
                                      ? "Create a location, then register a vNode to get started."
                                      : "Add your first location to organize infrastructure."
                            }
                            action={
                                isNode && (maintenance || locationFilter) ? (
                                    <Button
                                        className="secondary"
                                        onClick={() => {
                                            setMaintenance("");
                                            setLocationFilter("");
                                            setCursors([""]);
                                        }}
                                    >
                                        Clear filters
                                    </Button>
                                ) : can(base + 1) ? (
                                    <Button
                                        className="secondary"
                                        disabled={
                                            isNode &&
                                            can(64) &&
                                            locations.loading
                                        }
                                        onClick={newResource}
                                    >
                                        {isNode
                                            ? "Register vNode"
                                            : "New vNode location"}
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <div className="resource-list">
                            {!matches.length && (
                                <Empty
                                    showIcon={!isNode}
                                    title="No matches on this page"
                                    description="Try another name or clear the search."
                                    action={
                                        <Button
                                            className="secondary"
                                            onClick={() => setSearch("")}
                                        >
                                            Clear search
                                        </Button>
                                    }
                                />
                            )}
                            {matches.map((item) => (
                                <Link
                                    data-vp="inventory-row"
                                    className="resource-row"
                                    key={item.id}
                                    href={`/admin/${kind}/${item.id}`}
                                >
                                    <span
                                        className="resource-icon"
                                        style={
                                            !isNode &&
                                            (item as Location).color_hex
                                                ? {
                                                      color: `#${(item as Location).color_hex!.replace(/^#/, "")}`,
                                                  }
                                                : undefined
                                        }
                                    >
                                        {isNode ? (
                                            <Server size={19} />
                                        ) : (
                                            <MapPin size={19} />
                                        )}
                                    </span>
                                    <div className="resource-title">
                                        <strong>{item.label}</strong>
                                        <small>
                                            {"slug" in item
                                                ? locationSummary(item)
                                                : item.endpoint}
                                        </small>
                                    </div>
                                    {isNode && (
                                        <LocationTag
                                            location={locations.data?.locations.find(
                                                (location) =>
                                                    location.id ===
                                                    (item as VNode).location_id,
                                            )}
                                        />
                                    )}
                                    {isNode && (
                                        <NodeStatus node={item as VNode} />
                                    )}
                                    <ArrowUpRight size={16} />
                                </Link>
                            ))}
                        </div>
                    )}
                    <div className="pagination">
                        {cursor && (
                            <Button
                                className="secondary"
                                onClick={() =>
                                    setCursors((old) => old.slice(0, -1))
                                }
                            >
                                Previous page
                            </Button>
                        )}
                        {list.data?.next_cursor && (
                            <Button
                                className="secondary"
                                onClick={() =>
                                    setCursors((old) => [
                                        ...old,
                                        list.data!.next_cursor!,
                                    ])
                                }
                            >
                                Next page
                            </Button>
                        )}
                    </div>
                </>
            )}
            <AnimatePresence propagate>
                {form && (
                    <ResourceForm
                        {...form}
                        icon={
                            form.method && form.method !== "POST"
                                ? undefined
                                : isNode
                                  ? Server
                                  : MapPin
                        }
                        onClose={() => setForm(null)}
                        onSaved={refresh}
                    />
                )}
            </AnimatePresence>
            <AnimatePresence propagate>
                {confirm && (
                    <Confirm
                        {...confirm}
                        onConfirm={confirm.run}
                        onClose={() => setConfirm(null)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
