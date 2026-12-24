"use client";

import { createContext, useContext } from "react";
import { usePolledApiData } from "@/lib/use-polled-api-data";

// The panel chooses the placement and origin. Packages can only name pages
// in their own manifest and HTML files within their published dist directory.
export type ExtensionPage = { id: string; title: string; entry: string };
type LinkSlot = {
    slot: "workspace.navigation" | "instance.actions";
    label: string;
    page: string;
};
type CardSlot = { slot: "instance.overview"; title: string; entry: string };

export type Extension = {
    id: string;
    name: string;
    version: string;
    format_version: 1;
    pages: ExtensionPage[];
    slots: (LinkSlot | CardSlot)[];
    origin?: string;
    revision?: string;
    api_url?: string | null;
};

// The development launcher deliberately isolates previews from installed packages.
const preview =
    process.env.NODE_ENV === "development"
        ? process.env.NEXT_PUBLIC_VPANEL_LOCAL_EXTENSIONS
        : undefined;
const local: Extension[] | undefined = preview
    ? JSON.parse(preview)
    : undefined;

export function useRegistry(signedIn: boolean) {
    const path = signedIn && !local ? "/me/extensions" : null;
    const { data, error, refresh } = usePolledApiData<Extension[]>(
        path,
        60000,
        !!path,
    );
    return {
        preview: !!local,
        extensions: local ?? (error ? [] : (data ?? [])),
        loading: !!path && !data && !error,
        error,
        refresh,
    };
}

export const Registry = createContext<ReturnType<typeof useRegistry> | null>(
    null,
);
export function useExtensions() {
    const registry = useContext(Registry);
    if (!registry) throw new Error("Extension registry missing");
    return registry;
}

export function extensionHref(
    extension: Extension,
    page: string,
    instanceId?: string,
) {
    const path = `/extensions/${extension.id}/${page}`;
    return instanceId
        ? path + "?instance=" + encodeURIComponent(instanceId)
        : path;
}

export function extensionLinks(
    extensions: Extension[],
    slot: LinkSlot["slot"],
    instanceId?: string,
) {
    return extensions.flatMap((extension) =>
        extension.slots.flatMap((item) =>
            item.slot === slot
                ? [
                      {
                          label: item.label,
                          activePrefix: `/extensions/${extension.id}/`,
                          href: extensionHref(extension, item.page, instanceId),
                      },
                  ]
                : [],
        ),
    );
}
