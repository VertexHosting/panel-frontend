import { api } from "@/lib/api";
import { hasPermission, Permission } from "@/lib/permissions";
import { useApiData } from "@/lib/use-api-data";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useAuth } from "@/features/auth/session";
import {
    eventName,
    eventGroup,
    filterName,
    type WebhookEvent,
    type Filters,
    type Cursor,
} from "./webhooks";

export function EventSelector({
    events,
    slug,
    select,
}: {
    events: WebhookEvent[];
    slug: string;
    select: (event: WebhookEvent) => void;
}) {
    const groups = new Map<string, WebhookEvent[]>();
    for (const event of events) {
        const name = eventGroup(event.event);
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name)!.push(event);
    }
    const group = eventGroup(slug);
    const choices = groups.get(group) ?? [];
    return (
        <>
            <Label>
                Category
                <NativeSelect
                    value={group}
                    onChange={(e) => {
                        const first = groups.get(e.target.value)?.[0];
                        if (first) select(first);
                    }}
                >
                    {[...groups.keys()].map((name) => (
                        <option key={name}>{name}</option>
                    ))}
                </NativeSelect>
            </Label>
            <Label>
                Event
                <NativeSelect
                    value={slug}
                    onChange={(e) => {
                        const choice = choices.find(
                            (item) => item.event === e.target.value,
                        );
                        if (choice) select(choice);
                    }}
                >
                    {choices.map(({ event }) => (
                        <option key={event} value={event}>
                            {eventName(event)}
                        </option>
                    ))}
                </NativeSelect>
            </Label>
        </>
    );
}

type Resource = { id: string; name: string; vnode_id?: string };

async function loadResources(path: string, cancelled: () => boolean) {
    const items: Resource[] = [];
    let cursor: string | null = null;
    do {
        const suffix: string = cursor ? "&before=" + cursor : "";
        const page: Cursor & { resources: Resource[] } = await api(
            path + "?limit=100" + suffix,
        );
        items.push(...page.resources);
        cursor = page.next_cursor;
    } while (cursor && !cancelled());
    return items.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
}

function ResourceSelect({
    field,
    value,
    items,
    loading,
    message,
    choose,
}: {
    field: string;
    value?: string;
    items: Resource[];
    loading: boolean;
    message?: string;
    choose: (value: string) => void;
}) {
    const label = filterName(field);
    const counts = new Map<string, number>();
    for (const item of items)
        counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
    const missing = value && !items.some((item) => item.id === value);
    return (
        <Label>
            {label}
            <NativeSelect
                value={value ?? ""}
                disabled={loading || (!items.length && !value)}
                onChange={(e) => choose(e.target.value)}
            >
                <option value="">
                    {loading
                        ? "Loading…"
                        : "Any " +
                          (field === "vnode_id" ? label : label.toLowerCase())}
                </option>
                {missing && (
                    <option value={value}>
                        {loading ? "Loading…" : "Saved selection unavailable"} ·
                        …{value.slice(-6)}
                    </option>
                )}
                {items.map((item) => (
                    <option key={item.id} value={item.id}>
                        {item.name}
                        {(counts.get(item.name) ?? 0) > 1
                            ? " · …" + item.id.slice(-6)
                            : ""}
                    </option>
                ))}
            </NativeSelect>
            {!loading && (message || !items.length || missing) && (
                <small className="muted">
                    {message ||
                        (missing
                            ? "The saved filter will stay in place until you change it."
                            : "No matching resources.")}
                </small>
            )}
        </Label>
    );
}

function PanelResource({
    field,
    filters,
    choose,
}: {
    field: string;
    filters: Filters;
    choose: (value: string) => void;
}) {
    const { data, loading, error } = useApiData(
        "/webhooks/resources/" + field,
        loadResources,
    );
    const options =
        field === "instance_id" && filters.vnode_id
            ? data?.filter((item) => item.vnode_id === filters.vnode_id)
            : data;
    return (
        <ResourceSelect
            field={field}
            value={filters[field]}
            items={options ?? []}
            loading={loading}
            message={error}
            choose={choose}
        />
    );
}

function ApplicationSelect({
    filters,
    choose,
}: {
    filters: Filters;
    choose: (value: string) => void;
}) {
    const { access } = useAuth();
    const id = filters.instance_id;
    const url = id ? "/instances/" + encodeURIComponent(id) : null;
    const menuAccess =
        hasPermission(access, Permission.InstancesAppMenusUse) ||
        hasPermission(access, Permission.InstancesAppMenusManage);
    const apps = useApiData<Resource[]>(
        url && menuAccess ? url + "/menus/applications" : null,
    );
    const full = useApiData<{ id: string; config: { name: string } }[]>(
        url &&
            !menuAccess &&
            hasPermission(access, Permission.InstancesAppsView)
            ? url + "/applications"
            : null,
    );
    const options =
        apps.data ??
        full.data?.map((app) => ({ id: app.id, name: app.config.name }));
    return (
        <ResourceSelect
            field="application_id"
            value={filters.application_id}
            items={options ?? []}
            loading={!!id && (apps.loading || full.loading)}
            message={
                !id
                    ? "Choose an instance to see its applications."
                    : !menuAccess &&
                        !hasPermission(access, Permission.InstancesAppsView)
                      ? "You need access to applications to select one."
                      : apps.error || full.error
            }
            choose={choose}
        />
    );
}

export function SubscriptionFilters({
    fields,
    filters,
    change,
}: {
    fields: string[];
    filters: Filters;
    change: (filters: Filters) => void;
}) {
    function choose(field: string, value: string) {
        const next = { ...filters };
        if (value) next[field] = value;
        else delete next[field];
        if (field === "vnode_id" && value) delete next.instance_id;
        if (field === "instance_id" || !next.instance_id)
            delete next.application_id;
        change(next);
    }
    const ordered = fields.includes("vnode_id")
        ? ["vnode_id", ...fields.filter((name) => name !== "vnode_id")]
        : fields;
    return (
        <>
            {ordered.map((field) => {
                const select = (value: string) => choose(field, value);
                if (field === "path")
                    return (
                        <Label key={field}>
                            Exact path
                            <Input
                                placeholder="Any path"
                                value={filters.path ?? ""}
                                maxLength={1024}
                                onChange={(e) => select(e.target.value)}
                            />
                        </Label>
                    );
                if (field === "application_id")
                    return (
                        <ApplicationSelect
                            key={field + filters.instance_id}
                            filters={filters}
                            choose={select}
                        />
                    );
                return (
                    <PanelResource
                        key={field}
                        field={field}
                        filters={filters}
                        choose={select}
                    />
                );
            })}
        </>
    );
}
