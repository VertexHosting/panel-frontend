"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { AnimatePresence } from "motion/react";
import { ChevronLeft, ChevronRight, Search, UserPlus } from "lucide-react";
import { useAuth, allowed } from "@/lib/auth";
import { useData } from "@/lib/data";
import { displayName } from "@/lib/api";
import { PageHeader, Skeleton, ErrorNotice, Empty } from "@/components/common";
import {
    AccountEditor,
    Status,
    type Account,
} from "@/components/admin/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Directory = { users: Account[]; next_cursor: string | null };

export default function Users() {
    const { access } = useAuth();
    const [creating, setCreating] = useState(false);
    const [search, setSearch] = useState("");
    const [query, setQuery] = useState("");
    const [cursors, setCursors] = useState<string[]>([]);

    useEffect(() => {
        if (search.trim() === query) return;
        const timer = window.setTimeout(() => {
            setCursors([]);
            setQuery(search.trim());
        }, 240);
        return () => clearTimeout(timer);
    }, [query, search]);

    const params = new URLSearchParams({ limit: "25" });
    if (query) params.set("q", query);
    if (cursors.length) params.set("before", cursors[cursors.length - 1]);
    const users = useData<Directory>("/users?" + params);
    const next = users.data?.next_cursor;
    const canCreate =
        allowed(access, 47) &&
        access.roles.some(
            (role) =>
                role.kind === "everyone" &&
                role.position > access.highest_position,
        );

    return (
        <>
            <PageHeader
                title="Users"
                actions={
                    canCreate && (
                        <Button onClick={() => setCreating(true)}>
                            <UserPlus />
                            Create user
                        </Button>
                    )
                }
            />
            <div className="admin-stack">
                <div className="admin-search">
                    <Search size={17} />
                    <Input
                        type="search"
                        aria-label="Search users"
                        placeholder="Search by name, username or email"
                        maxLength={254}
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>
                {users.error && (
                    <ErrorNotice message={users.error} retry={users.refresh} />
                )}
                {users.loading ? (
                    <Skeleton />
                ) : (
                    users.data &&
                    (users.data.users.length ? (
                        <div className="surface-panel admin-directory">
                            {users.data.users.map((account) => {
                                const name = displayName(
                                    account.name,
                                    account.username,
                                );
                                return (
                                    <Link
                                        key={account.id}
                                        href={"/admin/users/" + account.id}
                                        prefetch={false}
                                    >
                                        <div className="admin-identity">
                                            <span
                                                className="admin-avatar"
                                                aria-hidden
                                            >
                                                {Array.from(
                                                    name,
                                                )[0]?.toUpperCase()}
                                            </span>
                                            <div>
                                                <strong>{name}</strong>
                                                <small>
                                                    @{account.username}
                                                </small>
                                            </div>
                                        </div>
                                        <span className="admin-email">
                                            {account.email}
                                        </span>
                                        <Status account={account} />
                                        <ChevronRight size={17} />
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <Empty
                            showIcon={false}
                            title="No users found"
                            description={
                                query
                                    ? "Try another name or email."
                                    : "There are no accounts on this page."
                            }
                        />
                    ))
                )}
                {(!!cursors.length || next) && (
                    <div className="admin-line">
                        <Button
                            className="secondary"
                            disabled={!cursors.length || users.loading}
                            onClick={() => setCursors(cursors.slice(0, -1))}
                        >
                            <ChevronLeft />
                            Previous
                        </Button>
                        <span className="muted">Page {cursors.length + 1}</span>
                        <Button
                            className="secondary"
                            disabled={!next || users.loading}
                            onClick={() =>
                                next && setCursors([...cursors, next])
                            }
                        >
                            Next
                            <ChevronRight />
                        </Button>
                    </div>
                )}
            </div>
            <AnimatePresence>
                {creating && (
                    <AccountEditor
                        key="create"
                        onClose={() => setCreating(false)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
