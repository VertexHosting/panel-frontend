import {
    ArrowLeft,
    Box,
    ChevronDown,
    ChevronRight,
    Eye,
    LayoutDashboard,
    Monitor,
    PanelLeft,
    Plus,
    Search,
    ShieldCheck,
} from "lucide-react";
import {
    AuthCredit,
    PanelFooter,
    SidebarCredit,
} from "@/features/config/branding";
import type { Appearance } from "@/features/config/panel-config";
import vertexIcon from "@/assets/vertex-icon.png";
import {
    adminTools,
    linksForSection,
    type Destination,
} from "@/components/navigation/links";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import "@/features/instances/instances.css";

export type Screen = "Instances" | "Settings" | "Sign in";

const administration: Destination[] = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    ...adminTools,
];
const account = linksForSection("Account", null, []);

function Navigation({
    settings,
    panelName,
}: {
    settings: boolean;
    panelName: string;
}) {
    // A compact set of destinations keeps the sample readable at preview scale.
    const links = settings ? account : administration.slice(0, 8);
    const current = settings ? "/preferences" : "/admin/instances";
    return (
        <>
            <header
                data-vp="header"
                data-edit="layout"
                className={
                    settings ? "app-header account-header" : "app-header"
                }
            >
                <div className="header-inner">
                    <div className="brand-group">
                        <Button
                            className="sidebar-toggle"
                            variant="ghost"
                            size="icon"
                            tabIndex={-1}
                            aria-label="Sidebar"
                        >
                            <PanelLeft />
                        </Button>
                        <a data-vp="brand" className="brand">
                            <img
                                data-edit="logo"
                                className="vertex-symbol"
                                src={vertexIcon.src}
                                width={32}
                                height={32}
                                alt=""
                            />
                            <strong data-edit="font">{panelName}</strong>
                        </a>
                    </div>
                    {settings ? (
                        <div className="account-context">
                            <span className="header-divider" />
                            <strong>Account</strong>
                        </div>
                    ) : (
                        <Button
                            className="section-switcher is-admin"
                            tabIndex={-1}
                        >
                            <ShieldCheck size={16} />{" "}
                            <span>Administration</span>{" "}
                            <ChevronDown size={13} />
                        </Button>
                    )}
                    <div data-vp="header-actions" className="header-actions">
                        {settings && (
                            <a className="account-return">
                                <ArrowLeft size={15} />
                                <span>Workspace</span>
                            </a>
                        )}
                        <Button
                            className="panel-search"
                            data-edit="raised"
                            tabIndex={-1}
                        >
                            <Search size={16} />
                            <span>Search</span>
                            <kbd>⌘ K</kbd>
                        </Button>
                        <span className="header-divider" />
                        <Button className="profile-trigger" tabIndex={-1}>
                            <span className="account-avatar">AM</span>
                            <ChevronDown size={13} />
                        </Button>
                    </div>
                </div>
            </header>
            <div className="section-bar" data-edit="layout">
                <nav data-vp="navigation" className="section-navigation">
                    {links.map(({ href, icon: Icon, label, group }, index) => (
                        <div
                            key={href}
                            className="nav-entry"
                            data-edit="accent"
                        >
                            {group && links[index - 1]?.group !== group && (
                                <h2 className="nav-group">{group}</h2>
                            )}
                            {/* The panel colors navigation icons by href. Keep the links inert. */}
                            <a
                                inert
                                href={href}
                                aria-current={
                                    current === href ? "page" : undefined
                                }
                            >
                                <span className="nav-symbol">
                                    <Icon size={16} />
                                </span>
                                <span className="nav-label">{label}</span>
                                {current === href && (
                                    <span className="section-indicator" />
                                )}
                            </a>
                        </div>
                    ))}
                </nav>
                <SidebarCredit preview />
            </div>
        </>
    );
}

const instances = [
    ["Web server", "container", "Frankfurt", "Production"],
    ["PostgreSQL", "virtual-machine", "Frankfurt", "Production"],
    ["Build runner", "container", "London", "Development"],
    ["Staging", "virtual-machine", "London", "Development"],
    ["Status page", "container", "Amsterdam", "Operations"],
    ["Monitoring", "container", "Amsterdam", "Operations"],
] as const;

function Instances() {
    return (
        <section className="guest" data-edit="title">
            <PageHeader
                title="Instances"
                actions={
                    <Button type="button" tabIndex={-1} data-edit="primary">
                        <Plus /> Create instance
                    </Button>
                }
            />
            <Input
                type="search"
                data-edit="focus"
                readOnly
                tabIndex={-1}
                inputMode="none"
                autoComplete="off"
                placeholder="Find an instance on this page"
            />
            <div
                className="guest-list instance-list"
                data-vp="instance-list"
                data-edit="surface"
            >
                {instances.map(([name, kind, city, team]) => (
                    <div
                        key={name}
                        data-vp="instance-card"
                        className="guest-item"
                        data-kind={kind}
                        data-edit="spacing"
                    >
                        <span className="guest-icon" data-edit="accent">
                            {kind === "container" ? <Box /> : <Monitor />}
                        </span>
                        <span data-edit="surface">
                            <a>
                                <strong data-vp="instance-name" data-edit="ink">
                                    {name}
                                </strong>
                            </a>
                            <small data-edit="muted">
                                {kind === "container"
                                    ? "Container"
                                    : "Virtual machine"}{" "}
                                · {city}
                            </small>
                        </span>
                        <small data-edit="muted">{team}</small>
                        <ChevronRight size={16} />
                    </div>
                ))}
            </div>
        </section>
    );
}

const preferences = [
    [
        "Advanced instance controls",
        "Show the guest shell, logs, agent tools and extra file actions.",
        true,
    ],
    ["Reduce motion", "Limit interface animations in this browser.", false],
] as const;

function Settings() {
    return (
        <>
            <div data-edit="title">
                <PageHeader title="Preferences" />
            </div>
            <section className="identity-card" data-edit="corners">
                <div className="identity-summary" data-edit="surface">
                    <span className="identity-avatar" data-edit="accent">
                        AM
                    </span>
                    <div>
                        <strong data-edit="ink">Akiyama Mizuki</strong>
                        <p data-edit="muted">@mizuki</p>
                        <small data-edit="muted">mizuki@example.com</small>
                    </div>
                </div>
            </section>
            <div className="settings-group" data-edit="corners">
                {preferences.map(([name, description, checked]) => (
                    <section
                        key={name}
                        className="settings-row"
                        data-edit="surface"
                    >
                        <div>
                            <h2 data-edit="ink">{name}</h2>
                            <p className="muted" data-edit="muted">
                                {description}
                            </p>
                        </div>
                        <Switch
                            checked={checked}
                            data-edit={checked ? "primary" : "raised"}
                            aria-label={name}
                            tabIndex={-1}
                        />
                    </section>
                ))}
            </div>
        </>
    );
}

function SignIn({ panelName }: { panelName: string }) {
    return (
        <main className="auth-layout" data-vp="auth" data-edit="wallpaper">
            <div
                data-vp="auth-window"
                className="auth-window"
                data-edit="surface"
            >
                <div className="auth-identity">
                    <img
                        data-vp="auth-logo"
                        data-edit="logo"
                        className="auth-symbol"
                        src={vertexIcon.src}
                        width={104}
                        height={104}
                        alt=""
                    />
                    <strong data-edit="font">{panelName}</strong>
                </div>
                <section data-vp="auth-panel" className="auth-panel">
                    <h1 data-edit="title">Sign in</h1>
                    {/* These are visual targets only. No credentials, editable fields or submit action. */}
                    <form method="dialog" autoComplete="off">
                        <label data-edit="focus">
                            Email
                            <span className="field-control" inert>
                                <Input
                                    readOnly
                                    type="text"
                                    autoComplete="off"
                                    placeholder="mizuki@example.com"
                                />
                            </span>
                        </label>
                        <label data-edit="focus">
                            Password
                            <span className="field-control" inert>
                                <Input
                                    readOnly
                                    type="text"
                                    autoComplete="off"
                                    placeholder="••••••••••"
                                />
                                <Button
                                    type="button"
                                    className="field-reveal"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Show password"
                                >
                                    <Eye size={17} />
                                </Button>
                            </span>
                        </label>
                        <Button
                            type="button"
                            tabIndex={-1}
                            className="primary"
                            data-edit="primary"
                        >
                            Sign in
                        </Button>
                    </form>
                    <nav className="auth-links" data-edit="accent">
                        <a>Forgot password?</a>
                        <a>Create account</a>
                    </nav>
                </section>
            </div>
            <AuthCredit preview />
        </main>
    );
}

export function SampleScreen({
    layout,
    screen,
    panelName,
}: {
    layout: Appearance;
    screen: Screen;
    panelName: string;
}) {
    if (screen === "Sign in") return <SignIn panelName={panelName} />;
    const settings = screen === "Settings";
    return (
        <div
            className="panel-frame"
            data-vp="panel"
            data-edit="canvas"
            data-section={settings ? "Account" : "Administration"}
            data-collapsed="false"
        >
            <Navigation settings={settings} panelName={panelName} />
            <main
                data-vp="content"
                className={settings ? "account-main" : "workspace-main"}
            >
                {settings ? <Settings /> : <Instances />}
            </main>
            <PanelFooter previewLayout={layout} />
        </div>
    );
}
