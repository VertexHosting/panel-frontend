import { human, type PermissionDetails } from "@/components/permission-list";
import { displayName } from "@/features/users/user";
import type { ProfileMember } from "@/features/users/member-profile";

type Data = Record<string, unknown>;
export type AuditEvent = {
    id: string;
    action: string;
    created_at: string;
    actor_id: string | null;
    actor?: ProfileMember | null;
    target_user_id: string | null;
    target_user?: ProfileMember | null;
    role_id: string | null;
    role_name?: string | null;
    panel_key_name?: string | null;
    instance_name?: string | null;
    vnode_label?: string | null;
    metadata: Data;
};

const actionLabels: Record<string, string> = {
    "panel_api_key.created": "Panel API key created",
    "panel_api_key.revoked": "Panel API key revoked",
    "api_key.created": "API key created",
    "api_key.revoked": "API key revoked",
    "panel_settings.updated": "Panel settings updated",
    "panel_settings.smtp_removed": "SMTP settings removed",
    "user.link_requested": "Account email requested",
    "user.sessions_revoked": "All sessions revoked",
    "user.session_revoked": "Session revoked",
    "role.created": "Role created",
    "role.updated": "Role updated",
    "role.deleted": "Role deleted",
    "role.moved": "Role reordered",
    "role.assigned": "Role assigned",
    "role.revoked": "Role removed",
    "roles.initialized": "Roles initialized",
    "owner.granted": "Owner access granted",
    "owner.transferred": "Ownership transferred",
    "instances.suspended": "Instance suspended",
    "instances.unsuspended": "Instance suspension lifted",
    "vnode.created": "vNode registered",
    "vnode.updated": "vNode updated",
    "vnode.deleted": "vNode removed",
    "vnode.endpoint_changed": "vNode endpoint changed",
    "vnode.maintenance_changed": "vNode maintenance changed",
    "vnode.credentials_rotated": "vNode API key replaced",
    "vnode.credentials_rewrapped": "vNode API key re-encrypted",
    "location.created": "vNode location created",
    "location.updated": "vNode location updated",
    "location.deleted": "vNode location deleted",
};

export function actionLabel(action: string) {
    return (
        actionLabels[action] ??
        human(action)
            .replace(/\bapp\b/g, "application")
            .replace(/\bexec\b/g, "command")
            .replace(/\bapi\b/g, "API")
            .replace(/\bsmtp\b/g, "SMTP")
    );
}
function object(value: unknown): Data {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Data)
        : {};
}
function text(value: unknown) {
    return typeof value === "string" && value.trim() ? value : "";
}
function payload(e: AuditEvent) {
    return e.metadata.details ? object(e.metadata.details) : e.metadata;
}

const fields: Record<string, string> = {
    smtp: "SMTP",
    smtp_password: "SMTP password",
    resend_api_key: "Resend API key",
    frontend_url: "Frontend URL",
    email_from_address: "Sender address",
    email_from_name: "Sender name",
    api_url: "Backend URL",
    sha256: "SHA-256",
    previous_sha256: "Previous SHA-256",
    size_bytes: "Size",
    color_hex: "Color",
    expires_in_days: "Lifetime in days",
    is_public: "Public",
    registration_enabled: "Registration",
    user_count: "Selected users",
    allowed: "Allowed permissions",
    denied: "Denied permissions",
    instance_permissions: "Instance permissions",
    workspace: "Workspace request",
    soft_delete: "Soft delete",
    display_name: "Display name",
    fields: "Changed settings",
    accepts_deployments: "Accepts deployments",
};
function fieldName(key: string) {
    return fields[key] ?? (key ? human(key) : "");
}

export function subject(e: AuditEvent) {
    const data = payload(e);
    const user = e.target_user
        ? displayName(e.target_user.name, e.target_user.username)
        : "";
    const role =
        text(object(data.after).name) || text(data.name) || e.role_name;
    if (e.action.startsWith("role."))
        return [role, user].filter(Boolean).join(" · ");
    if (data.new_name && data.old_name)
        return text(data.old_name) + " → " + text(data.new_name);
    if (e.instance_name) return e.instance_name;
    if (e.metadata.resource === "vnode")
        return text(data.label) || e.vnode_label || text(data.name);
    if (e.action === "user.deleted")
        return data.soft_delete ? "Soft deletion" : "Permanent deletion";
    if (user && e.target_user?.user_id !== e.actor_id) return user;
    if (Array.isArray(data.fields))
        return data.fields.map((v) => fieldName(text(v))).join(", ");
    return (
        text(data.label) ||
        text(data.name) ||
        text(data.slug) ||
        text(object(data.package).name) ||
        text(object(data.after).name)
    );
}

export function accountFallback(e: AuditEvent, canViewUsers: boolean) {
    if (e.metadata.panel_api_key_id) return e.panel_key_name || "Panel API key";
    if (e.actor_id)
        return canViewUsers ? "Account unavailable" : "Panel account";
    if (e.metadata.source === "local_cli") return "Local CLI";
    if (e.metadata.source === "startup") return "System startup";
    // A hard-deleted actor has a null foreign key too.
    return "System or former account";
}

function mask(value: unknown) {
    const raw = String(value ?? "0");
    return /^\d{1,1234}$/.test(raw) ? BigInt(raw) : null;
}
function permissionNames(bits: bigint, catalog: PermissionDetails[]) {
    if (!bits) return "None";
    const names: string[] = [];
    for (const p of catalog) {
        const flag = 1n << BigInt(p.bit);
        if ((bits & flag) !== 0n) {
            names.push(human(p.name));
            bits &= ~flag;
        }
    }
    if (bits) {
        const count = bits.toString(2).replaceAll("0", "").length;
        names.push(
            count +
                " " +
                (names.length ? "other " : "") +
                (count === 1 ? "permission" : "permissions"),
        );
    }
    return names.join(", ");
}
function valueText(value: unknown) {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number") return String(value);
    return text(value) || "None";
}

export type Fact = { label: string; value: string; before?: string };
// Only surface known, non-secret fields. The audit stream also contains IDs,
// opaque package metadata and credential-related operations.
export function details(e: AuditEvent, catalog: PermissionDetails[]): Fact[] {
    const data = payload(e);
    const facts: Fact[] = [];
    function add(label: string, value: string, before?: string) {
        facts.push({ label, value, before });
    }
    if (e.vnode_label) add("vNode", e.vnode_label);
    if (e.role_name && !data.name && !object(data.after).name)
        add("Role", e.role_name);
    if (data.old_name !== undefined)
        add("Name", valueText(data.new_name), valueText(data.old_name));
    if (data.previous_origin !== undefined)
        add(
            "Extension origin",
            valueText(data.origin),
            valueText(data.previous_origin),
        );
    if (Array.isArray(data.fields))
        add(
            "Changed settings",
            data.fields.map((v) => fieldName(text(v))).join(", "),
        );
    if (data.permission !== undefined) {
        const p = catalog.find((p) => p.bit === data.permission);
        if (p) add("Permission", human(p.name));
    }
    if (typeof data.operation === "string")
        add(
            "Operation",
            data.operation
                .replace(/([a-z])([A-Z])/g, "$1 $2")
                .replace(/^V[Nn]odes?/, "vNode"),
        );
    if (typeof data.workspace === "boolean")
        add("Access through", data.workspace ? "Workspace" : "Administration");
    const score = object(data.placement).score;
    if (typeof score === "number") add("Placement score", String(score));
    if (e.action === "instance.assignment_changed") {
        const kind = (owner: unknown, workspace: unknown) =>
            workspace ? "Workspace" : owner ? "Personal account" : "Unassigned";
        add(
            "Assignment",
            kind(data.owner, data.workspace),
            kind(data.previous, data.previous_workspace),
        );
    }
    if ("before" in data && typeof data.before !== "object") {
        const label =
            e.action === "role.moved"
                ? "Position"
                : e.action === "vnode.maintenance_changed"
                  ? "Maintenance mode"
                  : "Endpoint";
        add(label, valueText(data.after), valueText(data.before));
    }
    const before = object(data.before);
    const after = object(data.after);
    const diff =
        Object.keys(before).length > 0 || Object.keys(after).length > 0;
    const values = diff ? after : { ...data, ...object(data.package) };
    for (const key of [
        "name",
        "panel_name",
        "description",
        "color_hex",
        "position",
        "appearance",
        "registration_enabled",
        "active",
        "label",
        "slug",
        "endpoint",
        "is_public",
        "accepts_deployments",
        "load_offset",
        "listen_address",
        "public_address",
        "version",
        "filename",
        "identifier",
        "menus",
        "items",
        "suspended",
        "display_name",
        "enabled",
        "all_users",
        "user_count",
        "api_url",
        "expires_in_days",
        "soft_delete",
        "previous_sha256",
        "sha256",
    ]) {
        if (
            !(key in values || key in before) ||
            (diff && before[key] === values[key])
        )
            continue;
        add(
            fieldName(key),
            valueText(values[key]),
            diff ? valueText(before[key]) : undefined,
        );
    }
    for (const key of [
        "permissions",
        "instance_permissions",
        "allowed",
        "denied",
    ]) {
        if (!(key in values || key in before)) continue;
        const prior = mask(before[key]),
            current = mask(values[key]);
        if (prior === null || current === null) continue;
        const label = fieldName(key);
        if (!diff) add(label, permissionNames(current, catalog));
        else {
            const added = current & ~prior,
                removed = prior & ~current;
            if (added) add(label + " added", permissionNames(added, catalog));
            if (removed)
                add(label + " removed", permissionNames(removed, catalog));
        }
    }
    return facts;
}
