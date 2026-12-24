import type { DeploymentPolicy } from "./vnode";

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
