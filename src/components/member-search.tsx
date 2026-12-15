"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { Building2, Check, LoaderCircle, Search, X } from "lucide-react";
import { api, displayName, type User } from "@/lib/api";
import { ADMIN_ACCESS, allowed, useAuth } from "@/lib/auth";
import type { Workspace } from "@/lib/workspaces";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import styles from "./member-search.module.css";

type Space = Pick<Workspace, "id" | "name" | "owner" | "owner_name">;
export type SearchResult = (User & { assigned?: boolean }) | Space;

export function initials(name: string | undefined, username: string) {
    return (name?.trim() || username)
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => Array.from(word)[0])
        .join("")
        .toUpperCase();
}

export function useMemberFilter() {
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [cursors, setCursors] = useState<string[]>([]);

    useEffect(() => {
        if (search.trim() === query) return;
        const timer = window.setTimeout(
            () => {
                setCursors([]);
                setQuery(search.trim());
            },
            search.trim() ? 250 : 0,
        );
        return () => clearTimeout(timer);
    }, [query, search]);

    return { search, setSearch, query, cursors, setCursors };
}

type SearchProps = Omit<ComponentProps<"input">, "value" | "onChange"> & {
    value: string;
    onChange: (value: string) => void;
    busy?: boolean;
};

export function MemberSearchInput({
    value,
    onChange,
    busy,
    onKeyDown,
    placeholder = "Search by name, username or email",
    ...props
}: SearchProps) {
    const input = useRef<HTMLInputElement>(null);
    return (
        <div data-member-field="" className={styles.field}>
            <span className={styles.icon} aria-hidden>
                {busy ? (
                    <LoaderCircle size={17} className="spin" />
                ) : (
                    <Search size={17} />
                )}
            </span>
            <Input
                type="search"
                ref={input}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-label={placeholder}
                placeholder={placeholder}
                maxLength={254}
                data-member-search=""
                {...props}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === "Escape" && value) {
                        event.preventDefault();
                        event.stopPropagation();
                        onChange("");
                    } else onKeyDown?.(event);
                }}
            />
            {value && (
                <Button
                    type="button"
                    className={"icon-button " + styles.clear}
                    aria-label="Clear search"
                    onClick={() => {
                        onChange("");
                        input.current?.focus();
                    }}
                >
                    <X size={15} />
                </Button>
            )}
        </div>
    );
}

function Identity({ item }: { item: SearchResult }) {
    const space = "owner" in item;
    const name = space ? item.name : displayName(item.name, item.username);
    const detail = space
        ? "Owned by " +
          displayName(item.owner_name, item.owner) +
          (item.owner_name ? " · @" + item.owner : "")
        : (item.name ? "@" + item.username + " · " : "") + item.email;
    return (
        <>
            <span className={styles.avatar} aria-hidden>
                {space ? (
                    <Building2 size={18} />
                ) : (
                    initials(item.name, item.username)
                )}
            </span>
            <span className={styles.details}>
                <strong>{name}</strong>
                <span>{detail}</span>
            </span>
        </>
    );
}

export function SelectedMember({
    item,
    onChange,
}: {
    item: SearchResult | null;
    onChange: () => void;
}) {
    return (
        <div className={styles.selected}>
            {item ? (
                <Identity item={item} />
            ) : (
                <strong>Leave unassigned</strong>
            )}
            <Button type="button" className="text-button" onClick={onChange}>
                Change
            </Button>
        </div>
    );
}

async function findMatches(
    workspaces: boolean,
    query: string,
    roleId?: string,
): Promise<SearchResult[]> {
    if (workspaces)
        return api<Space[]>(
            "/workspaces/lookup?q=" + encodeURIComponent(query),
        );
    const params = new URLSearchParams({ limit: query ? "10" : "5" });
    if (query) params.set("q", query);
    if (roleId) params.set("role_id", roleId);
    const { users } = await api<{ users: SearchResult[] }>(
        "/users/lookup?" + params,
    );
    return users;
}

function normalize(value: string) {
    return value.trim().replace(/^@+/, "");
}

type PickerProps = {
    workspaces?: boolean;
    action?: string;
    onSelect: (item: SearchResult) => void;
    status?: (item: SearchResult) => string | undefined;
    roleId?: string;
};

export function MemberPicker({
    workspaces = false,
    action = "Select",
    status,
    onSelect,
    roleId,
}: PickerProps) {
    const { access } = useAuth();
    const id = useId();
    const [value, setValue] = useState("");
    const [active, setActive] = useState(-1);
    const [result, setResult] = useState<{
        query: string;
        items: SearchResult[];
        error?: string;
    }>();
    const query = normalize(value);
    const recent =
        !workspaces &&
        !value.trim() &&
        allowed(access, ADMIN_ACCESS) &&
        allowed(access, 40);
    const ready = recent || Array.from(query).length >= 2;

    useEffect(() => {
        if (!ready) return;
        let cancelled = false;
        const timer = window.setTimeout(
            async () => {
                try {
                    const items = await findMatches(workspaces, query, roleId);
                    if (!cancelled) setResult({ query, items });
                } catch (error) {
                    if (!cancelled)
                        setResult({
                            query,
                            items: [],
                            error: (error as Error).message,
                        });
                }
            },
            query ? 250 : 0,
        );
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query, ready, roleId, workspaces]);

    const current = ready && result?.query === query ? result : undefined;
    const items = current?.items ?? [];
    const loading = ready && !current;
    const available = items
        .map((item, index) => (status?.(item) ? -1 : index))
        .filter((index) => index >= 0);
    const activeId = available.includes(active) ? id + "-" + active : undefined;

    function move(direction: number) {
        if (!available.length) return;
        const start = activeId
            ? available.indexOf(active)
            : direction === 1
              ? -1
              : 0;
        const next =
            available[
                (start + direction + available.length) % available.length
            ];
        setActive(next);
        document
            .getElementById(id + "-" + next)
            ?.scrollIntoView({ block: "nearest" });
    }

    function feedback() {
        if (current?.error) return current.error;
        if (loading) return "Searching…";
        if (recent && items.length) return "Recently joined";
        if (!ready || recent) return "Enter at least 2 characters to search.";
        if (!items.length)
            return workspaces
                ? "No workspaces found. Try the owner’s username."
                : "No accounts found. Try another name or email.";
        return items.length + (items.length === 1 ? " match" : " matches");
    }

    return (
        <div className={styles.picker}>
            <MemberSearchInput
                value={value}
                busy={loading}
                placeholder={
                    workspaces ? "Search by workspace or owner" : undefined
                }
                maxLength={workspaces ? 100 : 254}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={items.length > 0}
                aria-controls={items.length ? id : undefined}
                aria-activedescendant={activeId}
                aria-describedby={id + "-status"}
                onBlur={() => setActive(-1)}
                onChange={(text) => {
                    setValue(text);
                    if (normalize(text) !== query) setResult(undefined);
                    setActive(-1);
                }}
                onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                        event.preventDefault();
                        move(event.key === "ArrowDown" ? 1 : -1);
                    } else if (event.key === "Enter") {
                        event.preventDefault();
                        if (activeId) onSelect(items[active]);
                        else if (query && available[0] === 0)
                            onSelect(items[0]);
                    }
                }}
            />
            <div className={styles.status} id={id + "-status"} role="status">
                {feedback()}
            </div>
            {items.length > 0 && (
                <div
                    className={styles.list}
                    id={id}
                    role="listbox"
                    aria-label={workspaces ? "Workspaces" : "Accounts"}
                >
                    {items.map((item, index) => {
                        const reason = status?.(item);
                        return (
                            <div
                                key={item.id}
                                id={id + "-" + index}
                                role="option"
                                aria-selected={active === index}
                                aria-disabled={!!reason}
                                className={styles.option}
                                onMouseDown={(event) => event.preventDefault()}
                                onPointerEnter={() =>
                                    setActive(reason ? -1 : index)
                                }
                                onClick={() => {
                                    if (!reason) onSelect(item);
                                }}
                            >
                                <Identity item={item} />
                                <span className={styles.action}>
                                    {reason ? (
                                        <>
                                            <Check size={14} />
                                            {reason}
                                        </>
                                    ) : (
                                        action
                                    )}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
