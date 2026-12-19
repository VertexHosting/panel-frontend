"use client";

import { useEffect, useState } from "react";
import type { DeploymentPolicy } from "./api";
import { useData } from "@/lib/data";

type Reading = number | null;
type Space = {
    total_bytes: Reading;
    used_bytes: Reading;
    available_bytes: Reading;
};
type Resources = {
    cpu_cores: Reading;
    memory_bytes: Reading;
    disk_bytes: Reading;
};
type Counts = { cpu: number; memory: number; disk: number };
export type Traffic = {
    received_bytes_total: number;
    transmitted_bytes_total: number;
    received_bytes_per_second: Reading;
    transmitted_bytes_per_second: Reading;
};

export type Health = {
    status: "online" | "offline" | "unauthorized" | "degraded" | "stale";
    checked_at: string;
    sampled_at_ms: Reading;
    ping_ms: Reading;
    api_ms: Reading;
    api_error: string | null;
    ping_error: string | null;
    inventory_available: boolean;
    storage_available: boolean;
};

export type NodeSummary = DeploymentPolicy & {
    health?: Health;
    load_offset: number;
    load_score?: number;
    placement_score?: number;
};

export function signedOffset(offset: number) {
    return offset > 0 ? "+" + offset : String(offset);
}

export type Point = {
    load_score: Reading;
    checked_at: string;
    sampled_at_ms: Reading;
    status: Health["status"];
    cpu: Reading;
    memory: Reading;
    storage: Reading;
    pool_used_bytes?: Reading;
    pool_disk_bytes: Reading;
    pool_disk_partial: boolean;
};

export type Host = {
    load: { score: number; cpu: number; memory: number; disk: number } | null;
    cpu: {
        model: string | null;
        architecture: string;
        physical_cores: Reading;
        logical_cores: Reading;
        utilization_percent: Reading;
    };
    memory: Space;
    storage: Space & {
        pool: string;
        pool_used_bytes?: Reading;
        pool_sampled_at_ms?: Reading;
    };
    uptime_seconds: Reading;
    load_average: number[] | null;
    network: Record<string, Traffic> | null;
    instances: {
        total: number;
        running: number;
        unknown: number;
        allocated: Resources;
        usage: Resources;
        missing_limits: Counts;
        measured: Counts;
    } | null;
    provisioning: (Resources & { limits_complete: boolean }) | null;
};

export type Report = {
    load_offset: number;
    placement_score: Reading;
    health: Health;
    sample: { sampled_at_ms: number; host: Host } | null;
    history: Point[];
};

export type Guests = {
    registrations?: Record<string, string>;
    sampled_at_ms: number;
    instances: Record<
        string,
        {
            kind: string | null;
            status: string | null;
            uptime_seconds: Reading;
            cpu_percent: Reading;
            cpu_limit_cores: Reading;
            memory_used_bytes: Reading;
            memory_limit_bytes: Reading;
            disk_pool: string | null;
            disk_used_bytes: Reading;
            disk_limit_bytes: Reading;
            disk_io: Record<
                string,
                { read_bytes_total: Reading; written_bytes_total: Reading }
            > | null;
            network: Record<string, Traffic> | null;
        }
    >;
};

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

export function bytes(value: Reading) {
    if (value == null) return "—";
    const units = ["B", "KiB", "MiB", "GiB", "TiB", "PiB", "EiB"];
    const unit = Math.min(
        units.length - 1,
        Math.floor(Math.log2(Math.max(1, value)) / 10),
    );
    return (
        (value / 1024 ** unit).toLocaleString(undefined, {
            maximumFractionDigits: 1,
        }) +
        " " +
        units[unit]
    );
}

export function duration(seconds: Reading) {
    if (seconds == null) return "—";
    if (seconds < 60) return seconds + "s";
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    if (hours >= 24) return Math.floor(hours / 24) + "d " + (hours % 24) + "h";
    return hours ? hours + "h " + (minutes % 60) + "m" : minutes + "m";
}

export function percent(value: Reading) {
    return value == null ? "—" : value.toFixed(1) + "%";
}

export function usage(space: Space) {
    return space.used_bytes == null || !space.total_bytes
        ? null
        : (space.used_bytes * 100) / space.total_bytes;
}

export function sampleTime(value: number | string) {
    return new Date(value).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "medium",
    });
}

// Never stack slow requests. A hidden tab resumes with a fresh reading.
export function usePolling(
    enabled: boolean,
    delay: number,
    refresh: () => Promise<void>,
) {
    useEffect(() => {
        if (!enabled) return;
        let timer: ReturnType<typeof setTimeout>;
        let stopped = false;
        let pending = false;
        const schedule = () => {
            if (!stopped && !document.hidden) timer = setTimeout(tick, delay);
        };
        async function tick() {
            if (pending || stopped || document.hidden) return;
            pending = true;
            try {
                await refresh();
            } finally {
                pending = false;
                schedule();
            }
        }
        const visibility = () => {
            clearTimeout(timer);
            if (!document.hidden) void tick();
        };
        schedule();
        document.addEventListener("visibilitychange", visibility);
        return () => {
            stopped = true;
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", visibility);
        };
    }, [enabled, delay, refresh]);
}

export function useTelemetry<T>(
    path: string | null,
    delay: number,
    live: boolean,
    load?: (path: string, cancelled: () => boolean) => Promise<T>,
) {
    const result = useData<T>(path, load);
    const [failed, setFailed] = useState("");
    useEffect(() => {
        if (!result.loading && !result.refreshing) setFailed(result.error);
    }, [result.loading, result.refreshing, result.error]);
    usePolling(
        Boolean(path) && live && !result.loading && !result.refreshing,
        delay,
        result.refresh,
    );
    return { ...result, error: result.error || failed };
}
