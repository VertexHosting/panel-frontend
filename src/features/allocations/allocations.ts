import { api } from "@/lib/api";
import type { PortPool, PortRange } from "@/features/vnodes/networking/network";

export type Assignment = {
    name: string;
    display_name?: string;
    state: string;
    network: string;
    addresses: { pool: string; address: string }[];
    port?: {
        pool: string | null;
        protocol: string;
        network_interface: string;
        listen_address: string;
        public_address?: string;
        target_address: string;
        public: PortRange;
        guest: PortRange;
    } | null;
};

export type GuestNetwork = {
    interfaces: Assignment[];
    ports: Assignment[];
    creation_error?: string;
    incus_devices?: unknown;
};

export type Guest = {
    id: string;
    name: string;
    networking: GuestNetwork | null;
};

type Page = { instances: Guest[]; next_cursor: string | null };

export async function allocationGuests(path: string, cancelled: () => boolean) {
    const guests: Guest[] = [];
    let cursor = "";
    do {
        const page: Page = await api(
            path + "?limit=50" + (cursor ? "&before=" + cursor : ""),
        );
        guests.push(...page.instances);
        cursor = page.next_cursor ?? "";
    } while (cursor && !cancelled());
    return guests;
}

export function publicAddress(source: {
    listen_address: string;
    public_address?: string;
}) {
    return source.public_address ?? source.listen_address;
}

export const v6 = (ip: string) => ip.includes(":");
export const endpoint = (ip: string, range: PortRange | number) => {
    const port =
        typeof range === "number"
            ? range
            : range.start === range.end
              ? range.start
              : range.start + "–" + range.end;
    return (v6(ip) ? "[" + ip + "]" : ip) + ":" + port;
};

export const ipv6First = (a: PortPool, b: PortPool) =>
    Number(v6(b.listen_address)) - Number(v6(a.listen_address));

export function compatible(nic: Assignment, pool: PortPool) {
    return (
        nic.state === "applied" &&
        nic.network === pool.network &&
        nic.addresses.some((a) => v6(a.address) === v6(pool.listen_address))
    );
}

export function* numbers(ranges: PortRange[]) {
    for (const { start, end } of ranges)
        for (let port = start; port <= end; port++) yield port;
}

export type Claim = { guest: Guest; assignment: Assignment };
export type Allocation = {
    ip: string;
    protocol: string;
    port: number;
    pool?: PortPool;
    claim?: Claim;
    status: "Assigned" | "Free" | "Reserved" | "Unavailable";
};

export function listAllocations(pools: PortPool[], guests: Guest[]) {
    const rows = new Map<string, Allocation>();
    const key = (ip: string, protocol: string, port: number) =>
        protocol + "/" + endpoint(ip, port);
    for (const pool of pools) {
        const { listen_address: ip, protocol } = pool;
        const free = new Set(numbers(pool.available));
        const reserved = new Set(numbers(pool.reserved));
        for (const port of numbers(pool.ports)) {
            const status = reserved.has(port)
                ? "Reserved"
                : free.has(port)
                  ? "Free"
                  : "Unavailable";
            rows.set(key(ip, protocol, port), {
                ip,
                protocol,
                port,
                pool,
                status,
            });
        }
    }
    for (const guest of guests) {
        for (const assignment of guest.networking?.ports ?? []) {
            if (!assignment.port) continue;
            const {
                listen_address: ip,
                protocol,
                public: range,
            } = assignment.port;
            for (const port of numbers([range])) {
                const id = key(ip, protocol, port);
                rows.set(id, {
                    ip,
                    protocol,
                    port,
                    pool: rows.get(id)?.pool,
                    claim: { guest, assignment },
                    status: "Assigned",
                });
            }
        }
    }
    return [...rows.values()].sort(
        (a, b) =>
            Number(v6(b.ip)) - Number(v6(a.ip)) ||
            a.ip.localeCompare(b.ip) ||
            a.port - b.port ||
            a.protocol.localeCompare(b.protocol),
    );
}
