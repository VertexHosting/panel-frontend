"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Markdown from "react-markdown";
import { ArrowLeft, ChevronRight, Link2 } from "lucide-react";
import { toast } from "sonner";
import { hasPermission, Permission, type Access } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { PortExample } from "@/features/help/port-example";
import { useAuth } from "@/features/auth/session";
import { loadGuides } from "@/features/help/topics";
import styles from "@/app/(panel)/help/help.module.css";

const destinations: Record<string, number[]> = {
    "/": [],
    "/workspaces": [],
    "/profile": [1],
    "/security": [],
    "/sessions": [7],
    "/preferences": [],
    "/admin/vnodes": [Permission.AdminAccess, Permission.VNodesView],
    "/admin/locations": [Permission.AdminAccess, Permission.LocationsView],
    "/admin/instances": [Permission.AdminAccess, Permission.InstancesView],
    "/admin/blueprints": [Permission.AdminAccess, Permission.BlueprintsView],
    "/admin/blueprints/editor": [
        Permission.AdminAccess,
        Permission.BlueprintsView,
        Permission.BlueprintsUpload,
    ],
    "/admin/users": [Permission.AdminAccess, Permission.UsersView],
    "/admin/api-keys": [Permission.AdminAccess, Permission.PanelApiKeysView],
    "/admin/roles": [Permission.AdminAccess, Permission.RolesView],
    "/admin/config": [Permission.AdminAccess, Permission.PanelConfigView],
    "/admin/config/editor": [
        Permission.AdminAccess,
        Permission.PanelConfigView,
        Permission.ThemesView,
        Permission.ThemesImport,
    ],
    "/admin/audit": [Permission.AdminAccess, Permission.AuditLogView],
};

function canVisit(access: Access, href: string) {
    return (
        Object.hasOwn(destinations, href) &&
        destinations[href].every((bit) => hasPermission(access, bit))
    );
}

function anchor(text: string) {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/-$/, "");
}

export default function GuidePage() {
    const { slug } = useParams<{ slug: string }>();
    const { access } = useAuth();
    const guides = useApiData("/help", loadGuides);
    const guide = guides.data?.find((item) => item.slug === slug);

    useEffect(() => {
        if (!guide || !window.location.hash) return;
        document
            .getElementById(window.location.hash.slice(1))
            ?.scrollIntoView();
    }, [guide]);

    if (guides.error)
        return <ErrorNotice message={guides.error} retry={guides.refresh} />;
    if (!guides.data) return <Skeleton />;
    if (!guide)
        return (
            <div className={styles.empty}>
                <h1>Guide unavailable</h1>
                <p>
                    This link may be out of date or you may need different
                    access.
                </p>
                <Link href="/help">Browse Help</Link>
            </div>
        );

    const headings = Array.from(
        guide.body.matchAll(/^## (.+)$/gm),
        (match) => match[1],
    );
    const related = guides.data.filter(
        (item) => item.topic === guide.topic && item.slug !== guide.slug,
    );
    async function copyLink() {
        try {
            await navigator.clipboard.writeText(
                window.location.origin +
                    window.location.pathname +
                    window.location.hash,
            );
            toast.success("Guide link copied");
        } catch {
            toast.error("Copy the link from your address bar.");
        }
    }

    return (
        <div className={styles.reader}>
            <div className={styles.toolbar}>
                <nav aria-label="Breadcrumb">
                    <Link href="/help">
                        <ArrowLeft size={15} /> Help
                    </Link>
                    <ChevronRight size={14} />
                    <span>{guide.topic}</span>
                </nav>
                <Button
                    className="secondary"
                    size="sm"
                    onClick={copyLink}
                    aria-label="Copy guide link"
                >
                    <Link2 />
                    <span>Copy link</span>
                </Button>
            </div>
            <div className={styles.columns}>
                <article className={styles.article}>
                    <h1>{guide.title}</h1>
                    <p className={styles.summary}>{guide.summary}</p>
                    <Markdown
                        skipHtml
                        components={{
                            h2({ children }) {
                                return (
                                    <h2 id={anchor(String(children))}>
                                        {children}
                                    </h2>
                                );
                            },
                            a({ href, children }) {
                                const visible =
                                    href &&
                                    (canVisit(access, href) ||
                                        guides.data?.some(
                                            (item) =>
                                                href === "/help/" + item.slug,
                                        ));
                                return visible ? (
                                    <Link href={href}>{children}</Link>
                                ) : (
                                    <strong>{children}</strong>
                                );
                            },
                        }}
                    >
                        {guide.body}
                    </Markdown>
                    {guide.slug === "addresses" && <PortExample />}
                </article>
                <aside className={styles.outline}>
                    <nav aria-label="On this page">
                        <h2>On this page</h2>
                        {headings.map((heading) => (
                            <a href={"#" + anchor(heading)} key={heading}>
                                {heading}
                            </a>
                        ))}
                    </nav>
                    {!!related.length && (
                        <nav aria-label="Related guides">
                            <h2>More in {guide.topic}</h2>
                            {related.map((item) => (
                                <Link
                                    key={item.slug}
                                    href={"/help/" + item.slug}
                                >
                                    {item.title}
                                </Link>
                            ))}
                        </nav>
                    )}
                    <Link href="/help" className={styles.all}>
                        <ArrowLeft size={14} /> All guides
                    </Link>
                </aside>
            </div>
        </div>
    );
}
