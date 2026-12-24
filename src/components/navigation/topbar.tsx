import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
    ArrowLeft,
    BookOpen,
    Check,
    ChevronDown,
    Info,
    Layers3,
    LogOut,
    PanelLeft,
    Search,
    Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
    Tooltip,
    TooltipTrigger,
    TooltipContent,
} from "@/components/ui/tooltip";
import type { User } from "@/features/users/user";
import { usePanelConfig } from "@/features/config/panel-config";
import { PreviewBar } from "@/features/themes/appearance-picker";
import { UserAvatar } from "@/features/users/user-avatar";
import vertexIcon from "@/assets/vertex-icon.png";
import { AboutVPanel } from "./about-vpanel";
import { sections, type Section } from "./links";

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
    section: Section;
    collapsed: boolean;
    onToggleSidebar: () => void;
    onSearch: () => void;
    onSignOut: () => Promise<void>;
}) {
    const settings = section === "Account";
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

                {settings ? (
                    <div className="account-context">
                        <span className="header-divider" />
                        <strong>Account</strong>
                    </div>
                ) : (
                    <SectionMenu canAdmin={canAdmin} section={section} />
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
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                className="panel-search"
                                onClick={onSearch}
                                aria-label="Quick navigation"
                            >
                                <Search size={16} />
                                <span>Search</span>
                                <kbd>⌘ K</kbd>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent className="tooltip" sideOffset={8}>
                            Quick navigation · ⌘ K
                        </TooltipContent>
                    </Tooltip>
                    <span className="header-divider" />
                    <AccountMenu
                        user={user}
                        section={section}
                        onSignOut={onSignOut}
                    />
                </div>
            </div>
        </header>
    );
}

function Brand() {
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

function SectionMenu({
    section,
    canAdmin,
}: {
    section: Section;
    canAdmin: boolean;
}) {
    const SectionIcon =
        sections.find((item) => item.label === section)?.icon ?? Layers3;

    return (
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
                <DropdownMenuLabel>Switch section</DropdownMenuLabel>
                {sections
                    .filter((item) => canAdmin || item.href !== "/admin")
                    .map((item) => (
                        <DropdownMenuItem key={item.href} asChild>
                            <Link className="menu-item" href={item.href}>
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
    );
}

function AccountMenu({
    user,
    section,
    onSignOut,
}: {
    user: User;
    section: Section;
    onSignOut: () => Promise<void>;
}) {
    const { showBranding } = usePanelConfig();
    const [busy, setBusy] = useState(false);
    const [aboutOpen, setAboutOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);

    async function handleSignOut(event: Event) {
        event.preventDefault();
        setBusy(true);
        try {
            await onSignOut();
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        ref={trigger}
                        className="profile-trigger"
                        aria-label={`Account menu for ${user.name}`}
                    >
                        <UserAvatar user={user} className="account-avatar" />
                        <ChevronDown size={13} />
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                    className="menu-content"
                    align="end"
                    sideOffset={12}
                    onCloseAutoFocus={(event) => {
                        if (showBranding && aboutOpen) event.preventDefault();
                    }}
                >
                    <DropdownMenuLabel className="menu-identity">
                        <strong>{user.name}</strong>
                        <small>{user.email}</small>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="menu-separator" />
                    <DropdownMenuItem asChild>
                        <Link className="menu-item" href="/profile">
                            <Settings2 size={16} />
                            Account settings<kbd>↗</kbd>
                        </Link>
                    </DropdownMenuItem>
                    {section !== "Help" && (
                        <DropdownMenuItem asChild>
                            <Link className="menu-item" href="/help">
                                <BookOpen size={16} /> Help
                            </Link>
                        </DropdownMenuItem>
                    )}
                    {showBranding && (
                        <DropdownMenuItem
                            className="menu-item"
                            aria-haspopup="dialog"
                            onSelect={() => setAboutOpen(true)}
                        >
                            <Info size={16} /> About vPanel
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                        className="menu-item"
                        disabled={busy}
                        onSelect={handleSignOut}
                    >
                        <LogOut size={16} />
                        {busy ? "Signing out…" : "Sign out"}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {showBranding && (
                <AboutVPanel
                    open={aboutOpen}
                    onOpenChange={setAboutOpen}
                    trigger={trigger}
                />
            )}
        </>
    );
}
