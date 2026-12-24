import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Empty } from "./feedback";

export function ResourceSearch({
    value,
    onChange,
    placeholder,
}: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
}) {
    return (
        <Label className="search-input">
            <Search size={16} />
            <Input
                aria-label="Search loaded records"
                placeholder={placeholder}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </Label>
    );
}

export function NoSearchResults({
    clear,
    showIcon = true,
}: {
    clear: () => void;
    showIcon?: boolean;
}) {
    return (
        <Empty
            showIcon={showIcon}
            title="No matches on this page"
            description="Try another name or clear the search."
            action={
                <Button className="secondary" onClick={clear}>
                    Clear search
                </Button>
            }
        />
    );
}

export function ResourceRow({
    href,
    icon,
    color,
    title,
    summary,
    children,
}: {
    href: string;
    icon: ReactNode;
    color?: string;
    title: string;
    summary: string;
    children?: ReactNode;
}) {
    return (
        <Link data-vp="inventory-row" className="resource-row" href={href}>
            <span
                className="resource-icon"
                style={color ? { color } : undefined}
            >
                {icon}
            </span>
            <div className="resource-title">
                <strong>{title}</strong>
                <small>{summary}</small>
            </div>
            {children}
            <ArrowUpRight size={16} />
        </Link>
    );
}

// The API only returns a next cursor. Keep earlier cursors so Back restores the same page.
export function ResourcePagination({
    cursors,
    setCursors,
    next,
}: {
    cursors: string[];
    setCursors: (cursors: string[]) => void;
    next: string | null;
}) {
    return (
        <div className="pagination">
            {cursors.length > 0 && (
                <Button
                    className="secondary"
                    onClick={() => setCursors(cursors.slice(0, -1))}
                >
                    Previous page
                </Button>
            )}
            {next && (
                <Button
                    className="secondary"
                    onClick={() => setCursors([...cursors, next])}
                >
                    Next page
                </Button>
            )}
        </div>
    );
}
