import { notFound } from "next/navigation";
import { ExtensionRoute } from "@/features/extensions/extension-route";

export default async function Page({
    params,
    searchParams,
}: {
    params: Promise<{ extension: string; page: string }>;
    searchParams: Promise<{ instance?: string | string[] }>;
}) {
    const route = await params;
    const { instance } = await searchParams;
    if (
        instance !== undefined &&
        (typeof instance !== "string" || !/^[1-9][0-9]{0,18}$/.test(instance))
    )
        notFound();

    return (
        <ExtensionRoute
            key={`${route.extension}:${route.page}:${instance ?? ""}`}
            slug={route.extension}
            pageId={route.page}
            instanceId={instance}
        />
    );
}
