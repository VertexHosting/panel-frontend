"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    ArrowUpRight,
    Box,
    Cable,
    ChevronLeft,
    ChevronRight,
    Globe2,
    Network,
    Server,
    X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
    NativeSelect,
    NativeSelectOption,
} from "@/components/ui/native-select";
import { publicAddress } from "@/features/allocations/allocations";
import { formatRanges, ipCount } from "./network";
import {
    buildNetworkMap,
    matchesInstance,
    type BridgeMap,
    type InstanceNode,
    type NetworkData,
    type PoolNode,
} from "./network-map-data";
import "./network-map.css";

type Props = NetworkData & {
    node: string;
    canReadAllocations: boolean;
    loading: boolean;
};

export function NetworkMap({
    node,
    networks,
    ips,
    ports,
    guests,
    canReadAllocations,
    loading,
}: Props) {
    const [selected, setSelected] = useState("");
    const { bridges, unavailable } = useMemo(
        () => buildNetworkMap({ networks, ips, ports, guests }),
        [networks, ips, ports, guests],
    );
    const map = bridges.find((item) => item.name === selected) ?? bridges[0];
    if (!map) {
        if (loading || !networks) return null;
        return <p className="muted">No networks to show for this vNode.</p>;
    }

    return (
        <div className="network-map">
            <MapView
                key={map.name}
                node={node}
                map={map}
                showInstances={Boolean(guests)}
                selector={
                    <NativeSelect
                        aria-label="Network to display"
                        value={map.name}
                        onChange={(event) => setSelected(event.target.value)}
                    >
                        {bridges.map((item) => (
                            <NativeSelectOption
                                key={item.name}
                                value={item.name}
                            >
                                {item.name}
                            </NativeSelectOption>
                        ))}
                    </NativeSelect>
                }
            />
            {!canReadAllocations && (
                <p>
                    Instance connections require permission to view instances
                    and their networking.
                </p>
            )}
            {canReadAllocations && !guests && (
                <p>
                    {loading
                        ? "Loading instance connections…"
                        : "Instance connections unavailable."}
                </p>
            )}
            {unavailable > 0 && (
                <p>
                    Network data unavailable for {unavailable}{" "}
                    {unavailable === 1 ? "instance" : "instances"} on this
                    vNode.
                </p>
            )}
        </div>
    );
}

const pageSize = 5;

function pageOf<T>(
    items: T[],
    page: number,
    change: (page: number) => void,
    label: string,
) {
    const last = Math.max(0, Math.ceil(items.length / pageSize) - 1);
    const current = Math.min(page, last);
    const first = current * pageSize;
    const visible = items.slice(first, first + pageSize);
    const header = (
        <div className="map-column-label">
            <span>{label}</span>
            {!last ? (
                items.length
            ) : (
                <>
                    <button
                        type="button"
                        aria-label={"Previous " + label.toLowerCase()}
                        disabled={!current}
                        onClick={() => change(current - 1)}
                    >
                        <ChevronLeft size={16} />
                    </button>
                    {first + 1}–{first + visible.length} of {items.length}
                    <button
                        type="button"
                        aria-label={"Next " + label.toLowerCase()}
                        disabled={current === last}
                        onClick={() => change(current + 1)}
                    >
                        <ChevronRight size={16} />
                    </button>
                </>
            )}
        </div>
    );
    return { visible, header };
}

function MapView({
    node,
    map,
    selector,
    showInstances,
}: {
    node: string;
    map: BridgeMap;
    selector: React.ReactNode;
    showInstances: boolean;
}) {
    const [query, setQuery] = useState("");
    const [focus, setFocus] = useState("");
    const [poolPage, setPoolPage] = useState(0);
    const [instancePage, setInstancePage] = useState(0);
    const pool = map.pools.get(focus);
    const instance = map.instances.get(focus);
    const term = query.trim().toLowerCase();
    const pools = [...map.pools.values()];
    const instances = [...map.instances.values()].filter((guest) =>
        matchesInstance(guest, term),
    );

    // Selecting a card filters only the opposite column. Keep the selected
    // card in view even when switching from a filtered list to the full one.
    const connectedPools = instance
        ? pools.filter((source) =>
              instance.connections.some((link) => link.source === source),
          )
        : pools;
    const connectedInstances = pool
        ? instances.filter((guest) =>
              guest.connections.some((link) => link.source === pool),
          )
        : instances;
    const left = pageOf(
        connectedPools,
        poolPage,
        (page) => {
            if (pool) setFocus("");
            setPoolPage(page);
        },
        "Pools",
    );
    const right = pageOf(
        connectedInstances,
        instancePage,
        (page) => {
            if (instance) setFocus("");
            setInstancePage(page);
        },
        "Instances",
    );

    function selectPool(source: PoolNode) {
        setFocus(source === pool ? "" : source.key);
        setPoolPage(Math.floor(pools.indexOf(source) / pageSize));
        setInstancePage(0);
    }

    function selectInstance(guest: InstanceNode) {
        setFocus(guest === instance ? "" : guest.id);
        setInstancePage(Math.floor(instances.indexOf(guest) / pageSize));
        setPoolPage(0);
    }

    return (
        <>
            <div className="map-tools">
                <label>
                    <Network size={16} />
                    Network {selector}
                </label>
                {showInstances && (
                    <Input
                        type="search"
                        placeholder="Find an instance, IP or port"
                        aria-label="Find an instance, IP or port in this network"
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setInstancePage(0);
                            setFocus("");
                        }}
                    />
                )}
            </div>
            <div className="map-canvas" data-instances={showInstances}>
                <div className="map-root">
                    <div>
                        <Server size={17} />
                        <span>{node}</span>
                    </div>
                    <div>
                        <Network size={17} />
                        <span>{map.name}</span>
                    </div>
                </div>
                <Wires
                    pools={left.visible}
                    instances={right.visible}
                    selectedPool={pool}
                    fromBridge
                />
                <div className="map-column">
                    {left.header}
                    {!left.visible.length && (
                        <span className="map-empty">
                            No pools on this network
                        </span>
                    )}
                    {left.visible.map((source) => (
                        <button
                            type="button"
                            className="map-item"
                            data-kind={source.kind}
                            key={source.key}
                            aria-pressed={pool === source}
                            onClick={() => selectPool(source)}
                        >
                            {source.kind === "ip" ? (
                                <Globe2 size={17} />
                            ) : (
                                <Cable size={17} />
                            )}
                            <span>
                                <strong>{poolTitle(source)}</strong>
                                <small>{poolSubtitle(source)}</small>
                            </span>
                        </button>
                    ))}
                </div>
                {showInstances && (
                    <>
                        <Wires
                            pools={left.visible}
                            instances={right.visible}
                            selectedPool={pool}
                            selectedInstance={instance}
                        />
                        <div className="map-column">
                            {right.header}
                            {!right.visible.length && (
                                <span className="map-empty">
                                    {term
                                        ? "No matching instances"
                                        : "No assigned instances"}
                                </span>
                            )}
                            {right.visible.map((guest) => {
                                const links = guest.connections.filter(
                                    (link) => !pool || link.source === pool,
                                );
                                return (
                                    <button
                                        type="button"
                                        key={guest.id}
                                        className="map-item"
                                        aria-pressed={instance === guest}
                                        onClick={() => selectInstance(guest)}
                                    >
                                        <Box size={17} />
                                        <span>
                                            <strong>{guest.name}</strong>
                                            <small>{links[0].address}</small>
                                        </span>
                                        {links.length > 1 && (
                                            <small>+{links.length - 1}</small>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>
            <div className="map-details">
                {instance ? (
                    <InstanceDetails instance={instance} />
                ) : pool ? (
                    <PoolDetails source={pool} />
                ) : (
                    <NetworkDetails map={map} />
                )}
                {(instance || pool) && (
                    <button
                        type="button"
                        aria-label="Clear selection"
                        onClick={() => setFocus("")}
                    >
                        <X size={16} />
                    </button>
                )}
            </div>
        </>
    );
}

// Card rows have equal heights and each column is vertically centered.
// Normalize to 100 units per row so the paths line up at any panel width.
function Wires({
    pools,
    instances,
    selectedPool,
    selectedInstance,
    fromBridge = false,
}: {
    pools: PoolNode[];
    instances: InstanceNode[];
    selectedPool?: PoolNode;
    selectedInstance?: InstanceNode;
    fromBridge?: boolean;
}) {
    const height = 100 * Math.max(2, pools.length, instances.length);
    const center = (i: number, count: number) =>
        height / 2 + 100 * (i - (count - 1) / 2);
    function wire(
        source: PoolNode,
        start: number,
        end: number,
        target?: InstanceNode,
    ) {
        const dimmed =
            (selectedPool && selectedPool !== source) ||
            (selectedInstance && selectedInstance !== target);
        return (
            <path
                key={source.key + "-" + end}
                data-kind={source.kind}
                data-dimmed={dimmed}
                vectorEffect="non-scaling-stroke"
                d={`M0 ${start} C45 ${start} 55 ${end} 100 ${end}`}
            />
        );
    }
    return (
        <div className="map-wires" aria-hidden="true">
            <svg viewBox={"0 0 100 " + height} preserveAspectRatio="none">
                {pools.map((source, i) => {
                    const y = center(i, pools.length);
                    if (fromBridge) return wire(source, height / 2, y);
                    return instances.map((guest, j) =>
                        guest.connections.some((link) => link.source === source)
                            ? wire(
                                  source,
                                  y,
                                  center(j, instances.length),
                                  guest,
                              )
                            : null,
                    );
                })}
            </svg>
        </div>
    );
}

function poolTitle(source: PoolNode) {
    return (
        source.name ??
        (source.kind === "ip" ? "Direct interfaces" : "Direct ports")
    );
}

function poolSubtitle({ pool, kind, name }: PoolNode) {
    const label = kind === "ip" ? "IP" : "Port";
    if (!pool)
        return name
            ? label + " pool · Details unavailable"
            : "No pool specified";
    const count =
        "addresses" in pool
            ? ipCount(pool.available)
            : pool.available_count.toLocaleString();
    return (
        ("addresses" in pool ? "IP" : pool.protocol.toUpperCase()) +
        " pool · " +
        count +
        " free"
    );
}

function NetworkDetails({ map }: { map: BridgeMap }) {
    const config = map.bridge?.network?.addressing;
    const addresses = [config?.ipv4, config?.ipv6].filter(
        (value) => value && value !== "none",
    );
    return (
        <div className="map-facts">
            <strong className="map-type">
                {map.bridge?.network?.type || "Network"}
            </strong>
            <span>
                {map.bridge
                    ? (map.bridge.owned ? "vNode" : "External") +
                      " · " +
                      map.bridge.state
                    : "Details unavailable"}
            </span>
            {addresses.map((ip) => (
                <span key={ip}>{ip}</span>
            ))}
            {map.pools.size > 0 && (
                <span className="map-hint">Select a pool for details.</span>
            )}
        </div>
    );
}

function PoolDetails({ source }: { source: PoolNode }) {
    const pool = source.pool;
    return (
        <div className="map-facts">
            <strong>{poolTitle(source)}</strong>
            {pool ? (
                <>
                    {"addresses" in pool ? (
                        <span>
                            {pool.public ? "Public" : "Private"} ·{" "}
                            {formatRanges(pool.addresses)}
                        </span>
                    ) : (
                        <span>
                            {pool.protocol.toUpperCase()} ·{" "}
                            {publicAddress(pool)} · {formatRanges(pool.ports)}
                        </span>
                    )}
                    <span>{pool.assigned.toLocaleString()} assigned</span>
                </>
            ) : (
                <span>{poolSubtitle(source)}</span>
            )}
        </div>
    );
}

function InstanceDetails({ instance }: { instance: InstanceNode }) {
    return (
        <div className="map-assignments">
            <Link prefetch={false} href={"/admin/instances/" + instance.id}>
                {instance.name}
                <ArrowUpRight size={15} />
            </Link>
            {instance.connections.map((link, index) => (
                <div key={index} data-kind={link.source.kind}>
                    <span>{poolTitle(link.source)}</span>
                    <span>{link.label}</span>
                    <strong>{link.address}</strong>
                    <span>{link.state}</span>
                </div>
            ))}
        </div>
    );
}
