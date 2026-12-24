import { useState } from "react";
import { Braces, CheckCircle2, Copy, Filter, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { EventSelector } from "./selectors";
import { filterName, type Filters, type WebhookEvent } from "./webhooks";

export function CopyButton({ value, label }: { value: string; label: string }) {
    return (
        <Button
            className="icon-button"
            aria-label={label}
            title={label}
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(value);
                    toast.success("Copied");
                } catch {
                    toast.error("Select the text and copy it manually.");
                }
            }}
        >
            <Copy />
        </Button>
    );
}

export function EventPreview({ events }: { events: WebhookEvent[] }) {
    const [slug, setSlug] = useState("instances.suspended");
    const [filters, setFilters] = useState<Filters>({});
    const event = events.find((item) => item.event === slug) ?? events[0];
    const sample = event.example;
    const matches = Object.entries(filters).every(
        ([key, id]) => id === sample.data[key],
    );
    const payload = JSON.stringify({ ...sample, filters }, null, 2);

    return (
        <section
            className="surface-panel wh-preview"
            aria-label="Event preview"
        >
            <div className="wh-fields">
                <div className="wh-heading">
                    <Braces size={20} />
                    <h2>Event preview</h2>
                </div>
                <p className="muted">
                    Try a subscription with sample data. Nothing here is saved
                    or sent.
                </p>
                <EventSelector
                    events={events}
                    slug={event.event}
                    select={(next) => {
                        setSlug(next.event);
                        setFilters({});
                    }}
                />
                {event.allowed_filters.length > 0 ? (
                    <>
                        <div className="wh-filter-grid">
                            {event.allowed_filters.map((key) => (
                                <Label key={key}>
                                    {filterName(key)}
                                    <Input
                                        inputMode={
                                            key === "path" ||
                                            key === "application_id"
                                                ? "text"
                                                : "numeric"
                                        }
                                        placeholder="Any"
                                        maxLength={
                                            key === "path"
                                                ? 1024
                                                : key === "application_id"
                                                  ? 32
                                                  : 19
                                        }
                                        value={filters[key] ?? ""}
                                        onChange={(e) => {
                                            const id = e.target.value;
                                            const next = { ...filters };
                                            if (id) next[key] = id;
                                            else delete next[key];
                                            setFilters(next);
                                        }}
                                    />
                                </Label>
                            ))}
                        </div>
                        <div className="wh-actions">
                            <Button
                                className="secondary"
                                onClick={() =>
                                    setFilters(
                                        Object.fromEntries(
                                            event.allowed_filters.map(
                                                (field) => [
                                                    field,
                                                    sample.data[field],
                                                ],
                                            ),
                                        ),
                                    )
                                }
                            >
                                <Filter />
                                Match sample
                            </Button>
                            <Button
                                className="icon-button"
                                aria-label="Clear filters"
                                title="Clear filters"
                                onClick={() => setFilters({})}
                            >
                                <RotateCcw />
                            </Button>
                        </div>
                    </>
                ) : (
                    <p className="muted">
                        This event covers every new user on the panel.
                    </p>
                )}
                <div
                    role="status"
                    className={"wh-result " + (matches ? "wh-good" : "wh-warn")}
                >
                    {matches ? (
                        <CheckCircle2 size={16} />
                    ) : (
                        <Filter size={16} />
                    )}
                    {matches
                        ? "This event would be delivered"
                        : "This event would be filtered out"}
                </div>
            </div>
            <div className="wh-code">
                <div className="wh-row">
                    <strong>Example payload</strong>
                    <CopyButton value={payload} label="Copy example JSON" />
                </div>
                <pre>{payload}</pre>
            </div>
        </section>
    );
}
