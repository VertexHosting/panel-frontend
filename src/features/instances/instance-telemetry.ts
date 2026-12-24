import { Permission } from "@/lib/permissions";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import type { Guests } from "@/features/vnodes/telemetry";
import type { InstancePanelProps } from "./instance";

type Sample = { instance: Guests["instances"][string] };
type Details = {
    instance: null | {
        status: string;
        type: string;
        architecture: string;
        ephemeral: boolean;
        description: string;
    };
    incus_name: string;
    status: string;
};
// Keep each endpoint on its own interval. The summary remains available during
// maintenance, while requests that contact the vNode pause.
export function useInstanceTelemetry(
    base: string,
    active: boolean,
    can: InstancePanelProps["can"],
) {
    const status = usePolledApiData<{ status: string }>(
        active ? base + "/status" : null,
        4000,
        true,
    );
    const stats = usePolledApiData<Sample>(
        active && can(Permission.InstancesStats) ? base + "/stats" : null,
        4000,
        true,
    );
    const details = usePolledApiData<Details>(
        active && can(Permission.InstancesDetails) ? base + "/details" : null,
        12000,
        true,
    );
    const reading =
        active && can(Permission.InstancesStats)
            ? stats.data?.instance
            : undefined;
    const live =
        active && can(Permission.InstancesDetails)
            ? details.data?.instance
            : undefined;
    const missing =
        details.data?.instance === null && details.data.status !== "creating";
    const power = missing ? null : (live?.status ?? reading?.status);
    const state = power?.toLowerCase();
    const running = state === "running";
    const creating = status.data?.status === "creating";
    return {
        status,
        stats,
        details,
        reading,
        live,
        missing,
        power,
        state,
        running,
        creating,
    };
}

export type InstanceTelemetry = ReturnType<typeof useInstanceTelemetry>;

export function powerLabel(
    telemetry: InstanceTelemetry,
    can: InstancePanelProps["can"],
) {
    const { creating, missing, power, status } = telemetry;
    if (creating) return "Creating";
    if (missing) return "Missing in Incus";
    if (power != null) return power;
    if (status.data?.status === "failed") return "Creation failed";
    if (!can(Permission.InstancesStats) && !can(Permission.InstancesDetails))
        return "Power state hidden";
    return "Awaiting readings";
}
