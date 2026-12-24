import {
    BookOpen,
    Box,
    KeyRound,
    LayoutDashboard,
    Layers3,
    MapPin,
    Package,
    PanelsTopLeft,
    Puzzle,
    ScrollText,
    Server,
    Settings2,
    Shield,
    ShieldCheck,
    UserRound,
    Users,
    Webhook,
    type LucideIcon,
} from "lucide-react";
import { hasPermission, Permission, type Access } from "@/lib/permissions";
import { extensionLinks, type Extension } from "@/features/extensions/registry";

export type Destination = {
    href: string;
    label: string;
    icon: LucideIcon;
    group?: string;
    activePrefix?: string;
};

export const helpPage: Destination = {
    href: "/help",
    label: "Help",
    icon: BookOpen,
};
export const sections = [
    { label: "Workspace", href: "/", icon: Layers3 },
    { label: "Administration", href: "/admin", icon: ShieldCheck },
    helpPage,
] as const;

export type Section = "Workspace" | "Administration" | "Help" | "Account";

const accountPages: Destination[] = [
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/security", label: "Security", icon: Shield },
    { href: "/sessions", label: "Sessions", icon: ScrollText },
    { href: "/preferences", label: "Preferences", icon: Settings2 },
];

const workspacePages: Destination[] = [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/workspaces", label: "Workspaces", icon: Layers3 },
];

export const adminTools = [
    {
        href: "/admin/instances",
        detail: "Containers and virtual machines",
        group: "Infrastructure",
        label: "Instances",
        icon: Box,
        bit: Permission.InstancesView,
    },
    {
        href: "/admin/blueprints",
        detail: "Packages and editor",
        group: "Infrastructure",
        label: "Blueprints",
        icon: Package,
        bit: Permission.BlueprintsView,
    },
    {
        href: "/admin/vnodes",
        detail: "Health and networking",
        group: "Infrastructure",
        label: "vNodes",
        icon: Server,
        bit: Permission.VNodesView,
    },
    {
        href: "/admin/locations",
        detail: "vNode regions",
        group: "Infrastructure",
        label: "Locations",
        icon: MapPin,
        bit: Permission.LocationsView,
    },
    {
        href: "/admin/users",
        detail: "Accounts and sessions",
        group: "Access",
        label: "Users",
        icon: Users,
        bit: Permission.UsersView,
    },
    {
        href: "/admin/roles",
        detail: "Permissions and hierarchy",
        group: "Access",
        label: "Roles",
        icon: Shield,
        bit: Permission.RolesView,
    },
    {
        href: "/admin/api-keys",
        detail: "Panel-wide integrations",
        group: "Access",
        label: "API keys",
        icon: KeyRound,
        bit: Permission.PanelApiKeysView,
    },
    {
        href: "/admin/audit",
        detail: "Panel activity",
        group: "System",
        label: "Audit logs",
        icon: ScrollText,
        bit: Permission.AuditLogView,
    },
    {
        href: "/admin/extensions",
        detail: "Packages, access and backends",
        group: "System",
        label: "Extensions",
        icon: Puzzle,
        bit: Permission.ExtensionsView,
    },
    {
        href: "/admin/webhooks",
        detail: "Events and deliveries",
        group: "System",
        label: "Webhooks",
        icon: Webhook,
        bit: Permission.WebhooksView,
    },
    {
        href: "/admin/config",
        detail: "Appearance and registration",
        group: "System",
        label: "Panel config",
        icon: Settings2,
        bit: Permission.PanelConfigView,
    },
];

const adminPages = [
    {
        href: "/admin",
        label: "Overview",
        icon: LayoutDashboard,
        bit: Permission.AdminAccess,
    },
    ...adminTools,
];

export function sectionForPath(path: string): Section {
    if (path === "/help" || path.startsWith("/help/")) return "Help";
    if (path === "/admin" || path.startsWith("/admin/"))
        return "Administration";
    if (accountPages.some((page) => page.href === path)) return "Account";
    return "Workspace";
}

export function linksForSection(
    section: Section,
    access: Access | null,
    extensions: Extension[],
): Destination[] {
    if (section === "Account") return accountPages;
    if (section === "Administration") {
        if (!access || !hasPermission(access, Permission.AdminAccess))
            return [];
        return adminPages.filter((page) => hasPermission(access, page.bit));
    }

    // Help has no sidebar, but its command palette still shows workspace pages.
    const links = [...workspacePages];
    for (const link of extensionLinks(extensions, "workspace.navigation")) {
        links.push({ ...link, icon: PanelsTopLeft });
    }
    return links;
}

export function activeLink(path: string, links: Destination[]) {
    for (const link of links) {
        if (path === link.href) return link;
        if (link.href === "/" && path.startsWith("/instances/")) return link;
        if (link.href === "/" || link.href === "/admin") continue;
        if (path.startsWith(link.href + "/")) return link;
    }

    // An extension can open a page that doesn't have its own sidebar entry.
    return links.find(
        (link) => link.activePrefix && path.startsWith(link.activePrefix),
    );
}
