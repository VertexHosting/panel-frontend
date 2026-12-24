"use client";

import { useState } from "react";
import {
    ArrowDownToLine,
    ArrowUpRight,
    Check,
    Package,
    RefreshCw,
    Search,
} from "lucide-react";
import { useApiData } from "@/lib/use-api-data";
import { bytes } from "@/lib/sizes";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    catalogUrl,
    loadCatalog,
    loadLibrary,
    maxBlueprintBytes,
    versionStatus,
    type OfficialBlueprint,
} from "./repository-api";
import type { SavedBlueprint } from "./blueprint-library";
import "./blueprint-repository.css";

function packageInfo(item: OfficialBlueprint) {
    return [
        item.instanceType === "container" && "Container",
        item.instanceType === "virtual-machine" && "Virtual machine",
        item.menus > 0 && (item.menus === 1 ? "1 menu" : item.menus + " menus"),
        item.variables > 0 &&
            (item.variables === 1
                ? "1 variable"
                : item.variables + " variables"),
        bytes(item.size),
    ]
        .filter(Boolean)
        .join(" · ");
}

type RepositoryActions = {
    importing: string | null;
    onImport?: (item: OfficialBlueprint) => void;
    onView: (saved: SavedBlueprint) => void;
};

export function BlueprintRepository({
    revision,
    ...actions
}: RepositoryActions & { revision: number }) {
    const [query, setQuery] = useState("");
    const catalog = useApiData(catalogUrl, loadCatalog);
    const search = query.trim().toLowerCase();
    const matches = catalog.data?.filter((item) =>
        [
            item.name,
            item.identifier,
            item.description,
            item.version,
            item.sha256,
        ].some((value) => value.toLowerCase().includes(search)),
    );

    return (
        <div className="bp-library bp-repository">
            <div className="bp-repo-toolbar">
                <div className="bp-search">
                    <Search size={16} />
                    <Input
                        type="search"
                        aria-label="Search official blueprints"
                        placeholder="Search repository"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                    />
                </div>
                <Button
                    className="secondary"
                    size="icon"
                    aria-label="Refresh repository"
                    title="Refresh repository"
                    disabled={
                        catalog.loading ||
                        catalog.refreshing ||
                        !!actions.importing
                    }
                    onClick={() => void catalog.refresh()}
                >
                    <RefreshCw />
                </Button>
            </div>
            {catalog.error && (
                <ErrorNotice message={catalog.error} retry={catalog.refresh} />
            )}
            {(catalog.loading || catalog.refreshing) && <Skeleton />}
            {matches && !catalog.refreshing && !catalog.error && (
                <RepositoryPackages
                    key={revision}
                    items={matches}
                    searching={!!search}
                    {...actions}
                />
            )}
            <div className="bp-repo-source">
                <a
                    href="https://vertexapp.net/vpanel/blueprints/repository/"
                    target="_blank"
                    rel="noreferrer"
                >
                    vertexapp.net <ArrowUpRight size={14} />
                </a>
                <span>
                    {actions.onImport
                        ? "Imports save a separate copy in your library."
                        : "You need blueprint upload permission to import packages."}
                </span>
            </div>
        </div>
    );
}

function RepositoryPackages({
    items,
    searching,
    importing,
    onImport,
    onView,
}: RepositoryActions & { items: OfficialBlueprint[]; searching: boolean }) {
    const library = useApiData("/blueprints", loadLibrary);
    if (!items.length)
        return (
            <div className="bp-empty">
                <strong>
                    {searching
                        ? "No matching blueprints"
                        : "No official blueprints yet"}
                </strong>
                {searching && (
                    <p className="muted">Try another name or version.</p>
                )}
            </div>
        );
    if (library.error)
        return <ErrorNotice message={library.error} retry={library.refresh} />;
    const packages = library.data;
    if (!packages) return <Skeleton />;
    return (
        <ul className="bp-list">
            {items.map((item) => {
                const versions = packages.get(item.identifier) ?? [];
                const saved = versions.find(
                    (saved) => saved.sha256 === item.sha256,
                );
                const status = !saved && versionStatus(item, versions);
                const pending = importing === item.sha256;
                return (
                    <li className="bp-row bp-repo-row" key={item.sha256}>
                        <Package size={20} aria-hidden />
                        <div className="bp-identity">
                            <strong>
                                {item.name} <span>{item.version}</span>
                            </strong>
                            {item.description && <p>{item.description}</p>}
                            <small>
                                {packageInfo(item)}
                                {status && <span> · {status}</span>}
                            </small>
                        </div>
                        {saved ? (
                            <Button
                                className="secondary"
                                onClick={() => onView(saved)}
                                aria-label={
                                    "Already imported. View " +
                                    item.name +
                                    " " +
                                    item.version
                                }
                                title="View saved blueprint"
                            >
                                <Check /> Already imported
                            </Button>
                        ) : item.size > maxBlueprintBytes ? (
                            <small>Exceeds 10 MB limit</small>
                        ) : (
                            onImport && (
                                <Button
                                    disabled={!!importing}
                                    aria-label={
                                        (pending ? "Importing " : "Import ") +
                                        item.name +
                                        " " +
                                        item.version
                                    }
                                    aria-busy={pending}
                                    onClick={() => onImport(item)}
                                >
                                    <ArrowDownToLine />{" "}
                                    {pending ? "Importing…" : "Import"}
                                </Button>
                            )
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
