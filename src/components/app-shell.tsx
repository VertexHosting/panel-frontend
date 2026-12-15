"use client";
import { AnimatePresence } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
    BookOpen,
    LayoutDashboard,
    Layers3,
    Settings2,
    Shield,
    ScrollText,
    UserRound,
} from "lucide-react";
import { adminTools } from "@/lib/admin-navigation";
import { api } from "@/lib/api";
import { allowed, ADMIN_ACCESS, useSession } from "@/lib/auth";
import {
    Topbar,
    SectionNavigation,
    QuickNavigation,
    PageTransition,
    type Destination,
} from "./shell";
import { ErrorNotice, Skeleton } from "./common";

const accountNavigation: Destination[] = [
    { href: "/profile", label: "Profile", icon: UserRound },
    { href: "/security", label: "Security", icon: Shield },
    { href: "/sessions", label: "Sessions", icon: ScrollText },
    { href: "/preferences", label: "Preferences", icon: Settings2 },
];
const helpPage: Destination = { href: "/help", label: "Help", icon: BookOpen };
const workspaceNavigation: Destination[] = [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/workspaces", label: "Workspaces", icon: Layers3 },
];

const adminPages = [
    {
        href: "/admin",
        label: "Overview",
        icon: LayoutDashboard,
        bit: ADMIN_ACCESS,
    },
    ...adminTools,
];

export function AppShell({ children }: { children: ReactNode }) {
    const { user, access, loading, error, signOut } = useSession();
    const path = usePathname();
    const router = useRouter();
    const [collapsed, setCollapsed] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [actionError, setActionError] = useState("");
    const help = path === "/help" || path.startsWith("/help/");
    const admin = path === "/admin" || path.startsWith("/admin/");
    const settings = accountNavigation.some((item) => item.href === path);
    const canAdmin = !!access && allowed(access, ADMIN_ACCESS);
    const adminNavigation = canAdmin
        ? adminPages.filter((page) => allowed(access, page.bit))
        : [];
    const blocked =
        admin &&
        !adminNavigation.some(
            ({ href }) =>
                path === href ||
                (href !== "/admin" && path.startsWith(href + "/")),
        );
    const navigation = settings
        ? accountNavigation
        : admin
          ? adminNavigation
          : workspaceNavigation;
    const section = help
        ? "Help"
        : settings
          ? "Account"
          : admin
            ? "Administration"
            : "Workspace";
    useEffect(() => {
        setSearchOpen(false);
    }, [path]);
    useEffect(() => {
        if (loading || error) return;
        if (!user) router.replace("/login");
        else if (access && blocked) router.replace(canAdmin ? "/admin" : "/");
    }, [loading, user, access, error, blocked, canAdmin, router]);
    useEffect(() => {
        const key = (event: KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === "k"
            ) {
                event.preventDefault();
                setSearchOpen((value) => !value);
            }
        };
        window.addEventListener("keydown", key);
        return () => window.removeEventListener("keydown", key);
    }, []);
    if (loading || (user && access && blocked))
        return (
            <main className="boot">
                <Skeleton />
            </main>
        );
    if (!user || !access)
        return (
            <main className="boot">
                {error ? (
                    <ErrorNotice
                        message={error}
                        retry={() => location.reload()}
                    />
                ) : (
                    <p className="muted">Redirecting to sign in…</p>
                )}
            </main>
        );
    return (
        <div
            data-vp="panel"
            className="panel-frame"
            data-section={section}
            data-collapsed={collapsed}
        >
            <a className="skip-link" href="#main-content">
                Skip to content
            </a>
            <Topbar
                user={user}
                canAdmin={canAdmin}
                section={section}
                collapsed={collapsed}
                onToggleSidebar={() => setCollapsed((current) => !current)}
                onSearch={() => setSearchOpen(true)}
                onSignOut={async () => {
                    try {
                        await api("/auth/logout", "POST", {});
                        signOut();
                        router.replace("/login");
                    } catch (error) {
                        setActionError((error as Error).message);
                    }
                }}
            />
            {!help && (
                <SectionNavigation label={section} navigation={navigation} />
            )}
            <main
                data-vp="content"
                id="main-content"
                tabIndex={-1}
                className={settings ? "account-main" : "workspace-main"}
                key={section}
            >
                {actionError && <ErrorNotice message={actionError} />}
                <PageTransition route={path}>{children}</PageTransition>
            </main>
            <AnimatePresence propagate>
                {searchOpen && (
                    <QuickNavigation
                        destinations={[...navigation, helpPage].map((item) => ({
                            ...item,
                            label:
                                item.label === "Overview"
                                    ? `${admin ? "Administration" : "Workspace"} overview`
                                    : item.label,
                        }))}
                        onClose={() => setSearchOpen(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
