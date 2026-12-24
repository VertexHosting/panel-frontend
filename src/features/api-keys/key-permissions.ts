import { Permission, hasPermission, type Access } from "@/lib/permissions";
import type { PermissionDetails } from "@/components/permission-list";

// Start with plain instance creation. Reinstall, guest exec and account
// management are powerful enough to require explicit selection.
const basicProvisioning = [
    "admin.access",
    "locations.view",
    "vnodes.view",
    "vnodes.report",
    "instances.view",
    "instances.create",
];

export function flag(bit: number) {
    return 1n << BigInt(bit);
}

export function keyPermissions(
    catalog: PermissionDetails[],
    access: Access,
    panel: boolean,
    panelMask: bigint,
    instanceMask: bigint,
) {
    const isAdmin = hasPermission(access, Permission.AdminAccess);
    const allowedInstances = BigInt(
        access.effective_instance_permissions ?? "0",
    );
    const available: PermissionDetails[] = [];
    const selected: PermissionDetails[] = [];
    let viewOwnInstances = 0n;
    let provisioning = 0n;
    let provisioningCount = 0;
    let hasAction = false;
    let requiresAdmin = panel;

    for (const permission of catalog) {
        const { name, bit, instance_scoped } = permission;
        const permissionBit = flag(bit);
        const hasPanelPermission = hasPermission(access, bit);
        const personal =
            name === "profile.view" || name === "permissions.view_catalog";
        const canGrantPanel = hasPanelPermission && (isAdmin || personal);
        const hasOwnScope = !panel && (allowedInstances & permissionBit) !== 0n;

        if (!canGrantPanel && !(instance_scoped && hasOwnScope)) continue;
        available.push(permission);

        if (hasOwnScope && name === "instances.view")
            viewOwnInstances = permissionBit;
        if (hasPanelPermission && basicProvisioning.includes(name)) {
            provisioning |= permissionBit;
            provisioningCount++;
        }

        if (((panelMask | instanceMask) & permissionBit) === 0n) continue;
        selected.push(permission);
        if (bit !== Permission.AdminAccess) hasAction = true;
        if ((panelMask & permissionBit) !== 0n && !personal)
            requiresAdmin = true;
    }

    // Only offer the preset when every permission it needs can be granted.
    if (provisioningCount !== basicProvisioning.length) provisioning = 0n;
    const needsAdmin =
        requiresAdmin && (panelMask & flag(Permission.AdminAccess)) === 0n;
    return {
        available,
        selected,
        isAdmin,
        hasAction,
        needsAdmin,
        viewOwnInstances,
        provisioning,
    };
}
