export type Access = {
    effective_permissions: string;
    effective_instance_permissions: string;
    highest_position: number;
    roles: { kind: string; position: number }[];
    is_owner: boolean;
};

// Bit positions match the API’s permissions/catalog.rs. The server authorizes every request.
export const Permission = {
    Administrator: 0,
    ProfileView: 1,
    ProfileUpdateName: 2,
    ProfileUpdateUsername: 3,
    ProfileChangeEmail: 4,
    ProfileChangePassword: 5,
    ProfileDelete: 6,
    SessionsViewOwn: 7,
    SessionsRevokeOwn: 8,
    SessionsRevokeAllOwn: 9,
    PermissionsViewCatalog: 10,
    RolesView: 16,
    RolesCreate: 17,
    RolesUpdate: 18,
    RolesUpdatePermissions: 19,
    RolesDelete: 20,
    RolesReorder: 21,
    RolesAssign: 22,
    RolesRevoke: 23,
    RolesViewMembers: 24,
    MembersViewRoles: 32,
    MembersViewPermissions: 33,
    UsersView: 40,
    UsersUpdateProfile: 41,
    UsersDisable: 42,
    UsersEnable: 43,
    UsersDelete: 44,
    SessionsViewAny: 45,
    SessionsRevokeAny: 46,
    UsersCreate: 47,
    UsersSendReset: 48,
    UsersChangeEmail: 49,
    LocationsView: 64,
    LocationsCreate: 65,
    LocationsUpdate: 66,
    LocationsDelete: 67,
    VNodesView: 80,
    VNodesCreate: 81,
    VNodesUpdate: 82,
    VNodesDelete: 83,
    VNodesUpdateEndpoint: 84,
    VNodesRotateCredentials: 85,
    VNodesSetMaintenance: 86,
    VNodesHealth: 87,
    VNodesReport: 88,
    VNodesGuestStats: 89,
    VNodesNetworking: 90,
    VNodesCreateNetwork: 91,
    VNodesCreateIpPool: 92,
    VNodesCreatePortPool: 93,
    VNodesReconcileNetworking: 94,
    AuditLogView: 96,
    VNodesUpdateNetwork: 97,
    VNodesDeleteNetwork: 98,
    VNodesUpdateIpPool: 99,
    VNodesDeleteIpPool: 100,
    VNodesUpdatePortPool: 101,
    VNodesDeletePortPool: 102,
    VNodesManageAllocationAliases: 103,
    InstancesView: 112,
    InstancesCreate: 113,
    InstancesImport: 114,
    InstancesAssign: 115,
    InstancesDelete: 116,
    InstancesStart: 117,
    InstancesStop: 118,
    InstancesResources: 119,
    InstancesDetails: 120,
    InstancesProvisioning: 121,
    InstancesReinstall: 122,
    InstancesExec: 123,
    InstancesTerminal: 124,
    InstancesLogs: 125,
    InstancesAgentView: 126,
    InstancesAgentManage: 127,
    InstancesAppsView: 128,
    InstancesAppsManage: 129,
    InstancesAppsPower: 130,
    InstancesAppsConsole: 131,
    InstancesFilesRead: 132,
    InstancesFilesWrite: 133,
    InstancesNetworking: 134,
    InstancesInterfaces: 135,
    InstancesPorts: 136,
    InstancesStats: 137,
    InstancesForget: 138,
    InstancesRename: 139,
    InstancesMenusUse: 140,
    InstancesMenusManage: 141,
    InstancesAppMenusUse: 142,
    InstancesAppMenusManage: 143,
    WorkspacesCreate: 144,
    WorkspacesJoin: 145,
    AdminAccess: 146,
    PanelConfigView: 152,
    PanelConfigCreate: 153,
    PanelConfigUpdate: 154,
    PanelConfigActivate: 155,
    PanelConfigDelete: 156,
    PanelConfigEmail: 157,
    PanelConfigResendKey: 158,
    PanelConfigFrontendUrl: 159,
    BlueprintsView: 160,
    BlueprintsUpload: 161,
    BlueprintsDownload: 162,
    BlueprintsUse: 163,
    BlueprintsDelete: 164,
    BlueprintsUpdate: 165,
    ThemesView: 168,
    ThemesImport: 169,
    ThemesExport: 170,
    ThemesApply: 171,
    ThemesDelete: 172,
    ThemesUpdate: 173,
    PanelConfigSmtp: 174,
    PanelConfigMailProvider: 175,
    InstancesSuspend: 176,
    InstancesUnsuspend: 177,
    InstancesForceStop: 178,
    InstancesBackupsView: 179,
    InstancesBackupsCreate: 180,
    InstancesBackupsDownload: 181,
    InstancesBackupsRestore: 182,
    InstancesBackupsDelete: 183,
    InstancesBackupSlots: 184,
    ApiKeysCreate: 185,
    PanelApiKeysView: 186,
    PanelApiKeysCreate: 187,
    PanelApiKeysRevoke: 188,
    ExtensionsView: 189,
    ExtensionsInstall: 190,
    ExtensionsManage: 191,
    ExtensionsSecrets: 192,
    ExtensionsDelete: 193,
    ExtensionsHost: 194,
    WebhooksView: 195,
    WebhooksManage: 196,
    WebhooksSecrets: 197,
} as const;

export function hasPermission(access: Access, bit: number) {
    if (access.is_owner) return true;
    const mask = BigInt(access.effective_permissions);
    if (hasBit(mask, Permission.Administrator)) return true;
    return hasBit(mask, bit);
}

// Masks arrive as decimal strings. A JS number would lose bits above 53.
export function hasBit(mask: bigint, bit: number) {
    return (mask & (1n << BigInt(bit))) !== 0n;
}

export function canManageRole(
    access: Access,
    role: {
        kind: string;
        position: number;
        permissions: string;
        instance_permissions: string;
    },
) {
    if (role.kind === "everyone") return access.is_owner;
    return (
        role.kind === "custom" &&
        role.position > access.highest_position &&
        (BigInt(role.permissions) & ~BigInt(access.effective_permissions)) ===
            0n &&
        (BigInt(role.instance_permissions ?? "0") &
            ~BigInt(access.effective_instance_permissions ?? "0")) ===
            0n
    );
}
