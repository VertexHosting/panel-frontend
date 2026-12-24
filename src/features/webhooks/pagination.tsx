import { Button } from "@/components/ui/button";

export function WebhookPager({
    history,
    next,
    change,
}: {
    history: string[];
    next: string | null;
    change: (history: string[]) => void;
}) {
    if (!history.length && !next) return null;
    return (
        <div className="wh-row wh-pager">
            <Button
                className="secondary"
                disabled={!history.length}
                onClick={() => change(history.slice(0, -1))}
            >
                Newer
            </Button>
            <Button
                className="secondary"
                disabled={!next}
                onClick={() => next && change([...history, next])}
            >
                Older
            </Button>
        </div>
    );
}

export function webhookPagePath(path: string, history: string[]) {
    const before = history.at(-1);
    return path + "?limit=20" + (before ? "&before=" + before : "");
}
