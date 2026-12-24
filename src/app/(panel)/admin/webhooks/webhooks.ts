export type Webhook = {
    id: string;
    name: string;
    url?: string;
    origin: string;
    description: string | null;
    enabled: boolean;
};

export type Filters = Record<string, string>;
export type WebhookEvent = {
    event: string;
    allowed_filters: string[];
    example: {
        type: string;
        event_id: string;
        timestamp: string;
        subscription_id: string;
        filters: Filters;
        data: Filters;
    };
};

export type Subscription = {
    id: string;
    event: string;
    filters: Filters;
};

export type Delivery = Subscription & {
    state: "pending" | "delivered" | "failed";
    event_id: string;
    subscription_id: string;
    created_at: string;
    attempts: number;
    last_http_status: number | null;
    last_attempt_at: string | null;
    next_attempt_at: string | null;
    last_error: string | null;
    data: Filters;
};

export type Cursor = { next_cursor: string | null };

export type Labels = Record<string, Record<string, string>>;

const groups: Record<string, [string, string]> = {
    instances: ["Instances", "Instance"],
    applications: ["Applications", "Application"],
    files: ["Files", "File"],
    backups: ["Backups", "Backup"],
    vnodes: ["vNodes", "vNode"],
    locations: ["Locations", "Location"],
    workspaces: ["Workspaces", "Workspace"],
    users: ["Users", "User"],
    roles: ["Roles", "Role"],
    members: ["Role assignments", "Member"],
    owners: ["Ownership", "Ownership"],
    api_keys: ["Personal API keys", "Personal API key"],
    panel_api_keys: ["Panel API keys", "Panel API key"],
    blueprints: ["Blueprints", "Blueprint"],
    extensions: ["Extensions", "Extension"],
    themes: ["Themes", "Theme"],
    panel_config: ["Panel presets", "Panel preset"],
    panel_settings: ["Panel settings", "Panel settings"],
    webhooks: ["Webhooks", "Webhook"],
};

export function eventGroup(slug: string) {
    const group = slug.split(".")[0];
    if (slug.startsWith("instances.menu")) return "Menus";
    if (slug.startsWith("instances.") && slug.endsWith("_requested"))
        return "Instance requests";
    return groups[group]?.[0] ?? group;
}

export function eventName(event: string) {
    const [group, action] = event.split(".");
    if (!groups[group] || !action) return event;
    if (event === "files.folder_created") return "Folder created";
    if (event === "roles.initialized") return "Roles initialized";
    const description = action
        .replaceAll("_", " ")
        .replace(/\bip\b/g, "IP")
        .replace(/\bsmtp\b/g, "SMTP")
        .replace(/\bapp\b/g, "application")
        .replace(/\bagent\b/g, "vNode Agent");
    return groups[group][1] + " " + description;
}

const names: Record<string, string> = {
    instance_id: "Instance",
    vnode_id: "vNode",
    application_id: "Application",
    user_id: "User",
    workspace_id: "Workspace",
    role_id: "Role",
    location_id: "Location",
    blueprint_id: "Blueprint",
    theme_id: "Theme",
    extension_id: "Extension",
    preset_id: "Panel preset",
    webhook_id: "Webhook",
    path: "Exact path",
};

export function filterName(name: string) {
    return names[name] ?? name;
}

export function scope(filters: Filters, labels?: Labels) {
    const values = Object.entries(filters);
    if (!values.length) return "Panel-wide";
    return values
        .map(([key, value]) => {
            if (key === "path") return value;
            const name = labels?.[key]?.[value];
            return name
                ? filterName(key) + " · " + name
                : filterName(key) + " …" + value.slice(-6);
        })
        .join(" / ");
}
