"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { usePolledApiData } from "@/lib/use-polled-api-data";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { PageHeader } from "@/components/page-header";
import type { Instance } from "@/features/instances/instance";
import { useExtensions, type Extension, type ExtensionPage } from "./registry";
import { ExtensionFrame } from "./frame";

export function ExtensionRoute({
    slug,
    pageId,
    instanceId,
}: {
    slug: string;
    pageId: string;
    instanceId?: string;
}) {
    const { extensions, loading, error, refresh } = useExtensions();
    if (loading) return <Skeleton />;
    if (error) return <ErrorNotice message={error} retry={refresh} />;
    const extension = extensions.find((candidate) => candidate.id === slug);
    const page = extension?.pages.find((candidate) => candidate.id === pageId);
    if (
        !extension ||
        !page ||
        (instanceId &&
            !extension.slots.some((item) => item.slot.startsWith("instance.")))
    ) {
        return (
            <ErrorNotice
                message="This extension page is unavailable."
                retry={refresh}
            />
        );
    }
    return (
        <ExtensionScreen
            extension={extension}
            page={page}
            instanceId={instanceId}
        />
    );
}

function ExtensionScreen({
    extension,
    page,
    instanceId,
}: {
    extension: Extension;
    page: ExtensionPage;
    instanceId?: string;
}) {
    // A pasted URL must go through the same instance access check as a click.
    const info = usePolledApiData<Instance>(
        instanceId ? "/me/instances/" + instanceId : null,
        15000,
        !!instanceId,
    );
    const instance = info.data;
    if (instanceId) {
        if (info.error)
            return <ErrorNotice message={info.error} retry={info.refresh} />;
        if (info.loading) return <Skeleton />;
        if (
            !instance ||
            instance.id !== instanceId ||
            instance.suspended ||
            instance.maintenance
        ) {
            return (
                <ErrorNotice
                    message="This instance is unavailable."
                    retry={info.refresh}
                />
            );
        }
    }

    return (
        <>
            <PageHeader
                title={page.title}
                actions={
                    instance && (
                        <Link
                            className="extension-back"
                            href={`/instances/${instance.id}`}
                        >
                            <ArrowLeft size={16} aria-hidden /> {instance.name}
                        </Link>
                    )
                }
            />
            <section className="extension-page surface-panel">
                <ExtensionFrame
                    extension={extension}
                    entry={page.entry}
                    title={page.title}
                    target={{ page: page.id }}
                    instance={instance ?? undefined}
                />
            </section>
        </>
    );
}
