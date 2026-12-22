"use client";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import Image from "next/image";
import vertexIcon from "@/assets/vertex-icon.png";
import { usePathname } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from "./ui/dropdown-menu";
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip";
import {
    Command as CommandRoot,
    CommandInput,
    CommandList,
    CommandGroup,
    CommandEmpty,
    CommandItem,
    CommandShortcut,
} from "./ui/command";
import { NavigationIndicator } from "./navigation-indicator";
import {
    ArrowLeft,
    BookOpen,
    Check,
    ChevronDown,
    Ellipsis,
    Layers3,
    LogOut,
    PanelLeft,
    Search,
    Settings2,
    ShieldCheck,
    type LucideIcon,
} from "lucide-react";
import type { User } from "@/lib/api";
import { useData } from "@/lib/data";
import type { Workspace } from "@/lib/workspaces";
import { loadGuides } from "@/lib/help";
import { usePanelConfig } from "@/lib/panel-config";
import { Dialog } from "./common";
import { NavigationLens } from "./cloud-glass";
import { PreviewBar } from "./appearance-picker";
import { UserAvatar } from "./user-avatar";

export type Destination = {
    href: string;
    label: string;
    icon: LucideIcon;
    group?: string;
    activePrefix?: string;
};
export function Brand() {
    const { data } = usePanelConfig();
    const name = data?.panel_name ?? "vPanel";
    return (
        <Link
            data-vp="brand"
            className="brand"
            href="/"
            aria-label={name + " home"}
        >
            <Image
                className="vertex-symbol"
                src={vertexIcon}
                alt=""
                width={32}
                height={32}
                sizes="32px"
                preload
            />
            <strong title={name}>{name}</strong>
        </Link>
    );
}

export function Hint({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>{children}</TooltipTrigger>
            <>
                <TooltipContent className="tooltip" sideOffset={8}>
                    {label}
                </TooltipContent>
            </>
        </Tooltip>
    );
}

const sections = [
    { label: "Workspace", href: "/", icon: Layers3 },
    { label: "Administration", href: "/admin", icon: ShieldCheck },
    { label: "Help", href: "/help", icon: BookOpen },
] as const;

export function Topbar({
    user,
    canAdmin,
    section,
    collapsed,
    onToggleSidebar,
    onSearch,
    onSignOut,
}: {
    user: User;
    canAdmin: boolean;
    section: (typeof sections)[number]["label"] | "Account";
    collapsed: boolean;
    onToggleSidebar: () => void;
    onSearch: () => void;
    onSignOut: () => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
    const settings = section === "Account";
    const SectionIcon =
        sections.find((item) => item.label === section)?.icon ?? Layers3;
    return (
        <header
            data-vp="header"
            className={`app-header ${settings ? "account-header" : ""}`}
        >
            <div className="header-inner">
                <div className="brand-group">
                    {section !== "Help" && (
                        <Button
                            className="sidebar-toggle"
                            variant="ghost"
                            size="icon"
                            aria-label={
                                collapsed ? "Show sidebar" : "Hide sidebar"
                            }
                            aria-controls="section-bar"
                            aria-expanded={!collapsed}
                            onClick={onToggleSidebar}
                        >
                            <PanelLeft />
                        </Button>
                    )}
                    <Brand />
                </div>
                <>
                    {settings ? (
                        <div className="account-context">
                            <span className="header-divider" />
                            <strong>Account</strong>
                        </div>
                    ) : (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    className={`section-switcher ${section === "Administration" ? "is-admin" : ""}`}
                                    aria-label={`Switch section, currently ${section}`}
                                >
                                    <SectionIcon size={16} />
                                    <span>{section}</span>
                                    <ChevronDown size={13} />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                className="menu-content section-menu"
                                align="start"
                                sideOffset={10}
                            >
                                <DropdownMenuLabel>
                                    Switch section
                                </DropdownMenuLabel>
                                {sections
                                    .filter(
                                        (item) =>
                                            canAdmin || item.href !== "/admin",
                                    )
                                    .map((item) => (
                                        <DropdownMenuItem
                                            key={item.href}
                                            asChild
                                        >
                                            <Link
                                                className="menu-item"
                                                href={item.href}
                                            >
                                                <item.icon size={16} />
                                                {item.label}
                                                {section === item.label && (
                                                    <Check
                                                        size={14}
                                                        className="section-check"
                                                    />
                                                )}
                                            </Link>
                                        </DropdownMenuItem>
                                    ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    <PreviewBar />
                    <div data-vp="header-actions" className="header-actions">
                        {settings && (
                            <Link
                                className="account-return"
                                href="/"
                                aria-label="Back to workspace"
                            >
                                <ArrowLeft size={15} />
                                <span>Workspace</span>
                            </Link>
                        )}
                        <Hint label="Quick navigation · ⌘ K">
                            <Button
                                className="panel-search"
                                onClick={onSearch}
                                aria-label="Quick navigation"
                            >
                                <Search size={16} />
                                <span>Search</span>
                                <kbd>⌘ K</kbd>
                            </Button>
                        </Hint>
                        <span className="header-divider" />
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    className="profile-trigger"
                                    aria-label={`Account menu for ${user.name}`}
                                >
                                    <UserAvatar
                                        user={user}
                                        className="account-avatar"
                                    />
                                    <ChevronDown size={13} />
                                </Button>
                            </DropdownMenuTrigger>
                            <>
                                <DropdownMenuContent
                                    className="menu-content"
                                    align="end"
                                    sideOffset={12}
                                >
                                    <DropdownMenuLabel className="menu-identity">
                                        <strong>{user.name}</strong>
                                        <small>{user.email}</small>
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator className="menu-separator" />
                                    <DropdownMenuItem asChild>
                                        <Link
                                            className="menu-item"
                                            href="/profile"
                                        >
                                            <Settings2 size={16} />
                                            Account settings<kbd>↗</kbd>
                                        </Link>
                                    </DropdownMenuItem>
                                    {section !== "Help" && (
                                        <DropdownMenuItem asChild>
                                            <Link
                                                className="menu-item"
                                                href="/help"
                                            >
                                                <BookOpen size={16} /> Help
                                            </Link>
                                        </DropdownMenuItem>
                                    )}
                                    <DropdownMenuItem
                                        className="menu-item"
                                        disabled={busy}
                                        onSelect={async (event) => {
                                            event.preventDefault();
                                            setBusy(true);
                                            try {
                                                await onSignOut();
                                            } finally {
                                                setBusy(false);
                                            }
                                        }}
                                    >
                                        <LogOut size={16} />
                                        {busy ? "Signing out…" : "Sign out"}
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </>
                        </DropdownMenu>
                    </div>
                </>
            </div>
        </header>
    );
}

function WorkspaceShortcuts() {
    const { preview, data } = usePanelConfig();
    const [wide, setWide] = useState(false);
    const path = usePathname();
    useEffect(() => {
        const media = window.matchMedia("(min-width: 1080px)");
        const update = () => setWide(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, []);
    const visible =
        wide && (preview ?? data?.appearance ?? "desktop") === "desktop";
    const list = useData<Workspace[]>(visible ? "/workspaces" : null);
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

export function SectionNavigation({
    navigation,
    label,
}: {
    navigation: Destination[];
    label: string;
}) {
    const path = usePathname();
    const nav = useRef<HTMLElement>(null);
    const { data, preview } = usePanelConfig();
    const appearance = preview ?? data?.appearance;

    const cloud = appearance === "cloud";
    const [narrow, setNarrow] = useState(false);
    const overflow = cloud && narrow && navigation.length > 4;
    const visible = overflow ? navigation.slice(0, 3) : navigation;
    const current =
        navigation.find(
            ({ href }) =>
                path === href ||
                (href === "/" && path.startsWith("/instances/")) ||
                (href !== "/" &&
                    href !== "/admin" &&
                    path.startsWith(href + "/")),
        ) ??
        navigation.find(
            ({ activePrefix }) => activePrefix && path.startsWith(activePrefix),
        );

    useEffect(() => {
        if (!cloud) return;
        const media = window.matchMedia("(max-width: 1030px)");
        const update = () => setNarrow(media.matches);
        update();
        media.addEventListener("change", update);
        return () => media.removeEventListener("change", update);
    }, [cloud]);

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
            {cloud && <NavigationLens target={nav} />}
            {label === "Workspace" && <WorkspaceShortcuts key={path} />}
        </div>
    );
}

export function QuickNavigation({
    destinations,
    onClose,
}: {
    destinations: Destination[];
    onClose: () => void;
}) {
    const router = useRouter();
    const [query, setQuery] = useState("");
    const guides = useData(query.trim() ? "/help" : null, loadGuides);

    return (
        <Dialog title="Search" onClose={onClose}>
            <CommandRoot className="vertex-command" loop>
                <CommandInput
                    autoFocus
                    placeholder="Search pages and guides…"
                    aria-label="Find a page or guide"
                    value={query}
                    onValueChange={setQuery}
                />
                <CommandList>
                    <CommandEmpty>
                        {guides.loading ? "Searching…" : "No results found."}
                    </CommandEmpty>
                    {destinations.map((item) => (
                        <CommandItem
                            key={item.href}
                            value={item.label}
                            onSelect={() => {
                                router.push(item.href);
                                onClose();
                            }}
                        >
                            <item.icon size={18} />
                            <span>{item.label}</span>
                            <CommandShortcut>↵</CommandShortcut>
                        </CommandItem>
                    ))}
                    {query.trim() && guides.data && (
                        <CommandGroup heading="Help">
                            {guides.data.map((guide) => (
                                <CommandItem
                                    key={guide.slug}
                                    value={guide.title}
                                    keywords={[guide.topic, guide.keywords]}
                                    onSelect={() => {
                                        router.push("/help/" + guide.slug);
                                        onClose();
                                    }}
                                >
                                    <BookOpen size={18} />
                                    <span>{guide.title}</span>
                                    <CommandShortcut>↵</CommandShortcut>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    )}
                </CommandList>
            </CommandRoot>
            <div className="command-footer">
                <span>
                    <kbd>↑</kbd>
                    <kbd>↓</kbd> to navigate
                </span>
                <span>
                    <kbd>esc</kbd> to close
                </span>
            </div>
        </Dialog>
    );
}

export function PageTransition({
    children,
    route,
}: {
    children: ReactNode;
    route: string;
}) {
    return (
        <div key={route} className="page-transition">
            {children}
        </div>
    );
}
