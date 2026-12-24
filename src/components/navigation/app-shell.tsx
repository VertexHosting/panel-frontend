"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { AnimatePresence } from "motion/react";
import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { useSession } from "@/features/auth/session";
import { PanelFooter } from "@/features/config/branding";
import { Registry, useRegistry } from "@/features/extensions/registry";
import { CommandPalette } from "./command-palette";
import { activeLink, linksForSection, sectionForPath } from "./links";
import { SectionNavigation } from "./section-navigation";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
    const { user, access, loading, error, signOut } = useSession();
    const registry = useRegistry(!!user && !!access);
    const path = usePathname();
    const { replace } = useRouter();
    const [collapsed, setCollapsed] = useState(false);
    // Each opening gets a new dialog, even if the previous one is still fading out.
    const [searchId, setSearchId] = useState<number | null>(null);
    const [actionError, setActionError] = useState("");

    const section = sectionForPath(path);
    const navigation = linksForSection(section, access, registry.extensions);
    const canAdmin = !!access && hasPermission(access, Permission.AdminAccess);
    const blocked =
        section === "Administration" && !activeLink(path, navigation);

    useEffect(() => {
        if (loading || error) return;
        if (!user) replace("/login");
        else if (access && blocked) replace(canAdmin ? "/admin" : "/");
    }, [loading, user, access, error, blocked, canAdmin, replace]);

    useEffect(() => {
        setSearchId(null);
    }, [path]);

    useEffect(() => {
        function toggleSearch(event: KeyboardEvent) {
            if (
                !(event.metaKey || event.ctrlKey) ||
                event.key.toLowerCase() !== "k"
            )
                return;
            event.preventDefault();
            if (event.repeat) return;
            const id = Date.now();
            setSearchId((current) => (current === null ? id : null));
        }
        window.addEventListener("keydown", toggleSearch);
        return () => window.removeEventListener("keydown", toggleSearch);
    }, []);

    async function handleSignOut() {
        try {
            await api("/auth/logout", "POST", {});
            signOut();
            replace("/login");
        } catch (error) {
            setActionError((error as Error).message);
        }
    }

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
                onSearch={() => setSearchId(Date.now())}
                onSignOut={handleSignOut}
            />
            {section !== "Help" && (
                <SectionNavigation label={section} navigation={navigation} />
            )}
            <main
                data-vp="content"
                id="main-content"
                tabIndex={-1}
                className={
                    section === "Account" ? "account-main" : "workspace-main"
                }
                key={section}
            >
                {actionError && <ErrorNotice message={actionError} />}
                <Registry.Provider value={registry}>
                    <div key={path} className="page-transition">
                        {children}
                    </div>
                </Registry.Provider>
            </main>
            <PanelFooter />
            <AnimatePresence mode="wait" propagate>
                {searchId !== null && (
                    <CommandPalette
                        key={user.id + "/" + searchId}
                        extensions={registry.extensions}
                        section={section}
                        onClose={() => setSearchId(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
