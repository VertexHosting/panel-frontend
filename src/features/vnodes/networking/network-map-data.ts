import {
    endpoint,
    publicAddress,
    type Guest,
} from "@/features/allocations/allocations";
import type { Bridge, IpPool, PortPool, PortRange } from "./network";

export type NetworkData = {
    networks: Bridge[] | null;
    ips: IpPool[] | null;
    ports: PortPool[] | null;
    guests: Guest[] | null;
};

export type PoolNode = {
    key: string;
    kind: "ip" | "port";
    name: string | null;
    pool?: IpPool | PortPool;
};

export type Connection = {
    source: PoolNode;
    label: string;
    address: string;
    state: string;
    listenAddress?: string;
    publicPorts?: PortRange;
    guestPorts?: PortRange;
};

export type InstanceNode = {
    id: string;
    name: string;
    connections: Connection[];
};

export type BridgeMap = {
    name: string;
    bridge?: Bridge;
    pools: Map<string, PoolNode>;
    instances: Map<string, InstanceNode>;
};

function poolNode(
    network: BridgeMap,
    kind: PoolNode["kind"],
    name: string | null,
) {
    // IP and port pools may share a name. An empty name groups unpooled
    // assignments without pretending that another pool owns them.
    const key = kind + ":" + (name ?? "");
    const existing = network.pools.get(key);
    if (existing) return existing;
    const source: PoolNode = { key, kind, name };
    network.pools.set(key, source);
    return source;
}

function instanceNode(network: BridgeMap, guest: Guest) {
    const existing = network.instances.get(guest.id);
    if (existing) return existing;
    const instance: InstanceNode = {
        id: guest.id,
        name: guest.name,
        connections: [],
    };
    network.instances.set(guest.id, instance);
    return instance;
}

// Use the bridge and pool references reported by vNode. Matching on IP or
// port range alone can attach a guest to the wrong network.
export function buildNetworkMap({ networks, ips, ports, guests }: NetworkData) {
    const maps = new Map<string, BridgeMap>();
    function network(name: string) {
        const existing = maps.get(name);
        if (existing) return existing;
        const entry: BridgeMap = {
            name,
            pools: new Map(),
            instances: new Map(),
        };
        maps.set(name, entry);
        return entry;
    }
    for (const bridge of networks ?? []) network(bridge.name).bridge = bridge;
    for (const pool of ips ?? [])
        poolNode(network(pool.network), "ip", pool.name).pool = pool;
    for (const pool of ports ?? [])
        poolNode(network(pool.network), "port", pool.name).pool = pool;

    let unavailable = 0;
    for (const guest of guests ?? []) {
        if (!guest.networking) {
            unavailable++;
            continue;
        }
        for (const nic of guest.networking.interfaces) {
            const map = network(nic.network);
            const instance = instanceNode(map, guest);
            const addresses = nic.addresses.length
                ? nic.addresses
                : [{ pool: null, address: "No static address" }];
            for (const { pool, address } of addresses) {
                instance.connections.push({
                    source: poolNode(map, "ip", pool),
                    label: nic.name,
                    address,
                    state: nic.state,
                });
            }
        }
        for (const assignment of guest.networking.ports) {
            const port = assignment.port;
            if (!port) continue;
            const map = network(assignment.network);
            instanceNode(map, guest).connections.push({
                source: poolNode(map, "port", port.pool),
                label:
                    (assignment.display_name || assignment.name) +
                    " · " +
                    port.protocol.toUpperCase() +
                    " · " +
                    port.network_interface,
                address:
                    endpoint(publicAddress(port), port.public) +
                    " → " +
                    endpoint(port.target_address, port.guest),
                listenAddress: endpoint(port.listen_address, port.public),
                publicPorts: port.public,
                guestPorts: port.guest,
                state: assignment.state,
            });
        }
    }

    const bridges = [...maps.values()].sort(
        (a, b) =>
            Number(Boolean(b.bridge?.owned)) -
                Number(Boolean(a.bridge?.owned)) ||
            Number(b.instances.size > 0) - Number(a.instances.size > 0) ||
            Number(b.pools.size > 0) - Number(a.pools.size > 0) ||
            a.name.localeCompare(b.name),
    );
    return { bridges, unavailable };
}

export function matchesInstance(instance: InstanceNode, query: string) {
    if (
        !query ||
        instance.name.toLowerCase().includes(query) ||
        instance.id.includes(query)
    )
        return true;
    const port = Number(query);
    for (const connection of instance.connections) {
        for (const range of [connection.publicPorts, connection.guestPorts]) {
            if (range && port >= range.start && port <= range.end) return true;
        }
        const fields = [
            connection.label,
            connection.address,
            connection.listenAddress,
            connection.source.name,
        ];
        if (fields.some((value) => value?.toLowerCase().includes(query)))
            return true;
    }
    return false;
}
