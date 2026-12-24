export type IpRange = { first: string; last: string };
export type PortRange = { start: number; end: number };

export type IpPool = {
    name: string;
    network: string;
    public: boolean;
    assigned: number;
    available: string;
    addresses: IpRange[];
    reserved: IpRange[];
};
export type PortPool = {
    name: string;
    network: string;
    protocol: string;
    listen_address: string;
    public_address?: string;
    assigned: number;
    assigned_ports?: PortRange[];
    available_count: number;
    available: PortRange[];
    ports: PortRange[];
    reserved: PortRange[];
};

export type Addressing = Record<
    | "ipv6"
    | "ipv4"
    | "nat6"
    | "nat4"
    | "dhcp6"
    | "dhcp4"
    | "dhcp6_enabled"
    | "dhcp4_enabled"
    | "dns_domain"
    | "dns_mode"
    | "dns_nameservers",
    string | null
>;

export type Bridge = {
    name: string;
    owned: boolean;
    state: string;
    network: {
        type: string;
        managed: boolean;
        description: string;
        addressing?: Addressing;
    } | null;
};

// Incus also marks bridges that are external to vNode as managed.
export function isManagedBridge(bridge: Bridge) {
    return (
        bridge.owned &&
        bridge.state === "applied" &&
        bridge.network?.type === "bridge" &&
        bridge.network.managed
    );
}

export type NetworkItem = Bridge | IpPool | PortPool;

export function formatRanges(ranges: (IpRange | PortRange)[]) {
    return ranges
        .map((range) => {
            const [start, end] =
                "first" in range
                    ? [range.first, range.last]
                    : [range.start, range.end];
            return start === end ? String(start) : start + "-" + end;
        })
        .join(", ");
}

export function ipCount(count: string) {
    return /^\d+$/.test(count) ? BigInt(count).toLocaleString() : count;
}
