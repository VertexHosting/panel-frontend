"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRouter } from "nextjs-toploader/app";
import { ArrowUpRight, ChevronRight, Search, X } from "lucide-react";
import { useApiData } from "@/lib/use-api-data";
import { ErrorNotice, Skeleton } from "@/components/feedback";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { TopicIcon } from "@/features/help/topic-icon";
import { loadGuides, searchGuides, type Guide } from "@/features/help/topics";
import styles from "./help.module.css";

export default function HelpPage() {
    const guides = useApiData("/help", loadGuides);
    if (guides.error)
        return <ErrorNotice message={guides.error} retry={guides.refresh} />;
    if (!guides.data) return <Skeleton />;
    return (
        <Suspense fallback={<Skeleton />}>
            <HelpDirectory guides={guides.data} />
        </Suspense>
    );
}

function HelpDirectory({ guides }: { guides: Guide[] }) {
    const params = useSearchParams();
    const router = useRouter();
    const [query, setQuery] = useState(() => params.get("q") ?? "");
    const input = useRef<HTMLInputElement>(null);
    const searching = !!query.trim();
    const results = searching ? searchGuides(guides, query) : [];
    const topics = Array.from(new Set(guides.map((guide) => guide.topic)));

    function update(value: string) {
        setQuery(value);
        window.history.replaceState(
            null,
            "",
            value ? "/help?q=" + encodeURIComponent(value) : "/help",
        );
    }

    useEffect(() => {
        function focus(event: KeyboardEvent) {
            if (
                event.key !== "/" ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                document.querySelector('[role="dialog"]')
            )
                return;
            if (
                event.target instanceof Element &&
                event.target.closest("input,textarea,select,[contenteditable]")
            )
                return;
            event.preventDefault();
            input.current?.focus();
        }
        window.addEventListener("keydown", focus);
        return () => window.removeEventListener("keydown", focus);
    }, []);

    return (
        <div className={styles.directory}>
            <div className={styles.heading}>
                <h1>Help</h1>
                <form
                    role="search"
                    className={styles.search}
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (results.length)
                            router.push("/help/" + results[0].guide.slug);
                    }}
                >
                    <Search size={18} />
                    <Input
                        ref={input}
                        placeholder="Search guides, settings and errors"
                        aria-label="Search Help"
                        autoComplete="off"
                        maxLength={120}
                        value={query}
                        onChange={(event) => update(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Escape") update("");
                        }}
                    />
                    {query ? (
                        <Button
                            type="button"
                            className="icon-button"
                            aria-label="Clear search"
                            onClick={() => {
                                update("");
                                input.current?.focus();
                            }}
                        >
                            <X />
                        </Button>
                    ) : (
                        <kbd>/</kbd>
                    )}
                </form>
            </div>

            {searching ? (
                <section className={styles.results}>
                    <h2 role="status">
                        {results.length === 1
                            ? "1 guide"
                            : results.length + " guides"}{" "}
                        found
                    </h2>
                    {results.map(({ guide, excerpt }) => (
                        <Link
                            className={styles.result}
                            key={guide.slug}
                            href={"/help/" + guide.slug}
                        >
                            <TopicIcon topic={guide.topic} />
                            <div>
                                <small>{guide.topic}</small>
                                <h3>{guide.title}</h3>
                                <p>{excerpt}</p>
                            </div>
                            <ChevronRight size={17} />
                        </Link>
                    ))}
                    {!results.length && (
                        <div className={styles.empty}>
                            <p>
                                Try a shorter phrase like “guest port”, “invite”
                                or “logs”.
                            </p>
                            <Button
                                className="secondary"
                                onClick={() => {
                                    update("");
                                    input.current?.focus();
                                }}
                            >
                                Browse all guides
                            </Button>
                        </div>
                    )}
                </section>
            ) : (
                <>
                    <nav
                        className={styles.shortcuts}
                        aria-label="Common questions"
                    >
                        <Link href="/help/first-steps">
                            Where’s my instance? <ArrowUpRight />
                        </Link>
                        <Link href="/help/connection">
                            Why can’t I connect? <ArrowUpRight />
                        </Link>
                        <Link href="/help/overrides">
                            How do I share one instance? <ArrowUpRight />
                        </Link>
                    </nav>
                    <div className={styles.topics}>
                        {topics.map((topic) => (
                            <section key={topic} className={styles.topic}>
                                <h2>
                                    <TopicIcon topic={topic} />
                                    {topic}
                                </h2>
                                {guides
                                    .filter((guide) => guide.topic === topic)
                                    .map((guide) => (
                                        <Link
                                            key={guide.slug}
                                            href={"/help/" + guide.slug}
                                        >
                                            {guide.title}
                                            <ChevronRight size={16} />
                                        </Link>
                                    ))}
                            </section>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
