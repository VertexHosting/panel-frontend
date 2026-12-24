import type { NodeSummary } from "./telemetry";

export type DeploymentPolicy = {
    accepts_deployments: boolean;
    location_accepts_deployments: boolean;
    maintenance_mode: boolean;
};

export function deploymentPause(node: DeploymentPolicy) {
    if (node.maintenance_mode) return "Maintenance";
    if (node.location_accepts_deployments === false) return "Location paused";
    if (node.accepts_deployments === false) return "Deployments paused";
    return null;
}

export type VNode = DeploymentPolicy & {
    id: string;
    label: string;
    endpoint: string;
};

export type RegisteredVNode = VNode &
    NodeSummary & {
        location_id: string;
        description: string | null;
        created_at: string;
        updated_at: string;
    };
