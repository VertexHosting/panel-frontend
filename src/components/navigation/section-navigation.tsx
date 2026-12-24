import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Ellipsis } from "lucide-react";
import { useApiData } from "@/lib/use-api-data";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { SidebarCredit } from "@/features/config/branding";
import { usePanelConfig } from "@/features/config/panel-config";
import type { Workspace } from "@/features/workspaces/workspace";
import { NavigationLens, useCloudNavigationScroll } from "./cloud-glass";
import { NavigationIndicator } from "./indicator";
import { activeLink, type Destination, type Section } from "./links";

export function SectionNavigation({
    navigation,
    label,
}: {
    navigation: Destination[];
    label: Section;
}) {
    const path = usePathname();
    const nav = useRef<HTMLElement>(null);
    const { appearance } = usePanelConfig();

    const cloud = appearance === "cloud";
    const mobile = useMediaQuery("(max-width: 720px)");
    useCloudNavigationScroll(nav, cloud ? label : null, mobile);
    const narrow = useMediaQuery("(max-width: 1030px)");
    const overflow = cloud && narrow && navigation.length > 4;
    const visible = overflow ? navigation.slice(0, 3) : navigation;
    const current = activeLink(path, navigation);

    useEffect(() => {
        const container = nav.current;
        const selected = container?.querySelector<HTMLElement>(
            '[aria-current="page"]',
        );
        if (!container || !selected) return;
        const revealCurrent = () => {
            if (container.clientWidth >= container.scrollWidth) return;
            const left = selected.offsetLeft;
            if (
                left < container.scrollLeft ||
                left + selected.offsetWidth >
                    container.scrollLeft + container.clientWidth
            ) {
                container.scrollLeft =
                    left - (container.clientWidth - selected.offsetWidth) / 2;
            }
        };
        const observer = new ResizeObserver(revealCurrent);
        observer.observe(container);
        revealCurrent();
        return () => observer.disconnect();
    }, [path, appearance, overflow]);
    return (
        <div id="section-bar" className="section-bar">
            <nav
                data-vp="navigation"
                className="section-navigation"
                ref={nav}
                aria-label={label + " navigation"}
            >
                {visible.map((item, index) => {
                    const active = item === current;
                    return (
                        <div className="nav-entry" key={item.href}>
                            {item.group &&
                                item.group !== navigation[index - 1]?.group && (
                                    <h2 className="nav-group">{item.group}</h2>
                                )}
                            <Link
                                href={item.href}
                                aria-current={active ? "page" : undefined}
                            >
                                <span className="nav-symbol">
                                    <item.icon size={16} />
                                </span>
                                <span className="nav-label">{item.label}</span>
                                {active && <SectionIndicator />}
                            </Link>
                        </div>
                    );
                })}
                {overflow && (
                    <MoreSections
                        items={navigation.slice(3)}
                        selected={current}
                    />
                )}
            </nav>
            {cloud && mobile && <NavigationLens target={nav} />}
            {label === "Workspace" && <WorkspaceShortcuts key={path} />}
            <SidebarCredit />
        </div>
    );
}

function WorkspaceShortcuts() {
    const { appearance } = usePanelConfig();
    const wide = useMediaQuery("(min-width: 1080px)");
    const path = usePathname();
    const visible = wide && appearance === "desktop";
    const list = useApiData<Workspace[]>(visible ? "/workspaces" : null);
    if (!visible || !list.data?.length) return null;
    return (
        <nav className="sidebar-spaces" aria-label="Shared workspaces">
            <h2>Shared</h2>
            {list.data.map((workspace) => {
                const href = "/workspaces/" + workspace.id;
                return (
                    <Link
                        key={href}
                        href={href}
                        aria-current={path === href ? "page" : undefined}
                    >
                        <span aria-hidden="true">
                            {workspace.name.slice(0, 1).toUpperCase()}
                        </span>
                        <strong>{workspace.name}</strong>
                    </Link>
                );
            })}
        </nav>
    );
}

function SectionIndicator() {
    return (
        <NavigationIndicator
            layoutId="section-indicator"
            className="section-indicator"
        />
    );
}

function MoreSections({
    items,
    selected,
}: {
    items: Destination[];
    selected?: Destination;
}) {
    const current = items.find((item) => item === selected);
    const Icon = current?.icon ?? Ellipsis;
    return (
        <div className="nav-entry">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <button
                        className="nav-more"
                        type="button"
                        aria-label={
                            current
                                ? current.label + ", more sections"
                                : "More sections"
                        }
                        aria-current={current ? "page" : undefined}
                    >
                        <span className="nav-symbol">
                            <Icon size={16} />
                        </span>
                        <span className="nav-label">
                            {current?.label ?? "More"}
                        </span>
                        {current && <SectionIndicator />}
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    className="menu-content"
                    align="end"
                    sideOffset={12}
                >
                    {items.map((item) => (
                        <DropdownMenuItem asChild key={item.href}>
                            <Link
                                className="menu-item"
                                href={item.href}
                                aria-current={
                                    current === item ? "page" : undefined
                                }
                            >
                                <item.icon size={17} />
                                {item.label}
                                {current === item && (
                                    <Check
                                        size={15}
                                        className="section-check"
                                    />
                                )}
                            </Link>
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}

function useMediaQuery(query: string) {
    const [matches, setMatches] = useState(false);
    useEffect(() => {
        const media = window.matchMedia(query);
        const update = () => setMatches(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, [query]);
    return matches;
}
