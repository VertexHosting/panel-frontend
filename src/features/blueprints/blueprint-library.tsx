"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Package, Search } from "lucide-react";
import { formatDate } from "@/lib/format-date";
import { useApiData } from "@/lib/use-api-data";
import { bytes } from "@/lib/sizes";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "./blueprint-library.css";

export type SavedBlueprint = {
    id: string;
    identifier: string;
    version: string;
    name: string;
    filename: string;
    size_bytes: number;
    sha256: string;
    created_at: string;
};

export type BlueprintDirectory = {
    blueprints: SavedBlueprint[];
    next_cursor: string | null;
};

export function BlueprintLibrary({
    onSelect,
    actions,
    compact = false,
}: {
    onSelect: (item: SavedBlueprint) => void;
    actions?: (item: SavedBlueprint) => ReactNode;
    compact?: boolean;
}) {
    const [input, setInput] = useState("");
    const [query, setQuery] = useState("");
    const [cursors, setCursors] = useState<string[]>([]);

    useEffect(() => {
        if (input.trim() === query) return;
        const timer = setTimeout(() => {
            setQuery(input.trim());
            setCursors([]);
        }, 200);
        return () => clearTimeout(timer);
    }, [input, query]);

    const params = new URLSearchParams({ limit: compact ? "5" : "25" });
    if (query) params.set("q", query);
    if (cursors.length) params.set("before", cursors[cursors.length - 1]);
    const list = useApiData<BlueprintDirectory>("/blueprints?" + params);
    const next = list.data?.next_cursor;

    return (
        <div className="bp-library" data-compact={compact}>
            <div className="bp-search">
                <Search size={16} />
                <Input
                    type="search"
                    value={input}
                    maxLength={255}
                    aria-label="Search blueprints"
                    placeholder={
                        compact
                            ? "Search saved blueprints"
                            : "Search by name, identifier, version, filename or checksum"
                    }
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") event.preventDefault();
                    }}
                />
            </div>
            {list.loading && <Skeleton />}
            {list.error && (
                <ErrorNotice message={list.error} retry={list.refresh} />
            )}
            {list.data &&
                (list.data.blueprints.length ? (
                    <div className="bp-list">
                        {list.data.blueprints.map((item) => (
                            <div className="bp-row" key={item.id}>
                                <button
                                    className="bp-select"
                                    type="button"
                                    onClick={() => onSelect(item)}
                                >
                                    <Package size={19} aria-hidden />
                                    <span className="bp-identity">
                                        <strong>
                                            {item.name}{" "}
                                            <span>{item.version}</span>
                                        </strong>
                                        <small>
                                            {item.filename} · {item.identifier}
                                        </small>
                                    </span>
                                    <span className="bp-meta">
                                        <small>
                                            {formatDate(item.created_at)}
                                        </small>
                                        <small>
                                            {bytes(item.size_bytes)} ·{" "}
                                            <code title={item.sha256}>
                                                {item.sha256.slice(0, 10)}
                                            </code>
                                        </small>
                                    </span>
                                    <ChevronRight size={15} />
                                </button>
                                {actions && (
                                    <div className="bp-actions">
                                        {actions(item)}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="bp-empty">
                        <strong>
                            {query
                                ? "No matching blueprints"
                                : "No saved blueprints"}
                        </strong>
                        <p className="muted">
                            {query
                                ? "Try a different name or version."
                                : compact
                                  ? "Choose a local .vbp file instead."
                                  : "Packages saved here are available when you create or reinstall an instance."}
                        </p>
                    </div>
                ))}
            {(!!next || !!cursors.length) && (
                <div className="bp-pages">
                    <Button
                        type="button"
                        className="secondary"
                        disabled={!cursors.length || list.loading}
                        onClick={() => setCursors(cursors.slice(0, -1))}
                    >
                        <ChevronLeft />
                        Previous
                    </Button>
                    <span className="muted">Page {cursors.length + 1}</span>
                    <Button
                        type="button"
                        className="secondary"
                        disabled={!next || list.loading}
                        onClick={() => next && setCursors([...cursors, next])}
                    >
                        Next
                        <ChevronRight />
                    </Button>
                </div>
            )}
        </div>
    );
}
