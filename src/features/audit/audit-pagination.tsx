import { startTransition, useEffect, useState } from "react";
import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    LoaderCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { AuditEvent } from "./audit-details";

type AuditPage = {
    events: AuditEvent[];
    next_cursor: string | null;
};

type PageRequest = {
    cursors: string[];
    fromFooter: boolean;
};

export function useAuditPages() {
    const [page, setPage] = useState<(AuditPage & PageRequest) | null>(null);
    const [pending, setPending] = useState<PageRequest | null>({
        cursors: [],
        fromFooter: false,
    });
    const [error, setError] = useState("");

    useEffect(() => {
        if (!pending) return;
        let cancelled = false;
        async function fetchPage(request: PageRequest) {
            const before = request.cursors.at(-1);
            const query: Record<string, string | number> = { limit: 50 };
            if (before) query.before = before;
            try {
                const result = await api<AuditPage>(
                    "/access/audit-log",
                    "GET",
                    undefined,
                    query,
                );
                if (cancelled) return;
                // Only advance the page number and history with the rows they belong to.
                startTransition(() => {
                    setPage({ ...request, ...result });
                    setPending(null);
                });
            } catch (cause) {
                if (cancelled) return;
                const message =
                    cause instanceof Error
                        ? cause.message
                        : "Couldn’t load audit logs.";
                const denied =
                    cause instanceof ApiError &&
                    (cause.status === 401 || cause.status === 403);
                if (!page || denied) {
                    setPage(null);
                    setError(message);
                } else {
                    toast.error(message);
                }
                setPending(null);
            }
        }

        void fetchPage(pending);
        return () => {
            cancelled = true;
        };
    }, [pending, page]);

    function load(cursors: string[], fromFooter = false) {
        if (pending) return;
        setError("");
        setPending({ cursors, fromFooter });
    }

    return { page, pending, error, load };
}

export function AuditPager({
    page,
    busy,
    load,
    footer = false,
}: {
    page: AuditPage & PageRequest;
    busy: boolean;
    load: (cursors: string[], fromFooter: boolean) => void;
    footer?: boolean;
}) {
    const { cursors, next_cursor } = page;
    if (!cursors.length && !next_cursor) return null;

    return (
        <nav
            className="audit-pager"
            aria-label={
                footer ? "Audit pages below events" : "Audit pages above events"
            }
        >
            <span className="audit-page-number">Page {cursors.length + 1}</span>
            {cursors.length > 1 && (
                <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Back to latest"
                    aria-disabled={busy}
                    onClick={() => load([], footer)}
                >
                    <ChevronsLeft aria-hidden />
                    <span>Latest</span>
                </Button>
            )}
            {busy && (
                <LoaderCircle className="audit-pending" aria-hidden size={14} />
            )}
            <div className="audit-directions">
                <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Newer events"
                    disabled={!cursors.length}
                    aria-disabled={busy || !cursors.length}
                    onClick={() => load(cursors.slice(0, -1), footer)}
                >
                    <ChevronLeft aria-hidden /> Newer
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Older events"
                    disabled={!next_cursor}
                    aria-disabled={busy || !next_cursor}
                    onClick={() =>
                        next_cursor && load([...cursors, next_cursor], footer)
                    }
                >
                    Older <ChevronRight aria-hidden />
                </Button>
            </div>
        </nav>
    );
}
