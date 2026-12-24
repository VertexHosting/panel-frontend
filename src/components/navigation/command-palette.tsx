import { useRef, useState } from "react";
import { useRouter } from "nextjs-toploader/app";
import {
    ArrowLeft,
    ChevronRight,
    CornerDownLeft,
    LoaderCircle,
    Plus,
    RefreshCw,
    SearchX,
} from "lucide-react";
import { toast } from "sonner";
import { useApiData } from "@/lib/use-api-data";
import { Dialog } from "@/components/dialogs";
import {
    Command,
    CommandInput,
    CommandList,
    CommandGroup,
    CommandItem,
} from "@/components/ui/command";
import { useAuth } from "@/features/auth/session";
import type { Extension } from "@/features/extensions/registry";
import { loadGuides } from "@/features/help/topics";
import {
    actions,
    commandResults,
    searchCommands,
    type Action,
    type PowerRequest,
    type Result,
} from "./command-results";
import { PowerConfirmation } from "./power-confirmation";
import { useCommandResources } from "./use-command-resources";
import type { Section } from "./links";
import "./command-palette.css";

const pageSize = 30;

export function CommandPalette({
    extensions,
    section,
    onClose,
}: {
    extensions: Extension[];
    section: Section;
    onClose: () => void;
}) {
    const router = useRouter();
    const { access } = useAuth();
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState("");
    const [scope, setScope] = useState<Action | null>(null);
    const [limit, setLimit] = useState(pageSize);
    const [power, setPower] = useState<PowerRequest | null>(null);
    const { instances, nodes, instanceSources, nodeSource } =
        useCommandResources(access, section === "Administration");

    // “restart web” and picking Restart instance → Web follow the same path.
    const phrase = query.toLowerCase();
    const prefix =
        !scope &&
        actions.find(
            ({ id, label }) =>
                phrase.startsWith(id + " ") &&
                !label.toLowerCase().startsWith(phrase),
        );
    const action = scope ?? (prefix ? prefix.id : null);
    const term = prefix ? query.slice(prefix.id.length + 1) : query;
    const guides = useApiData(
        !action && term.trim() ? "/help" : null,
        loadGuides,
    );
    const commands = commandResults(
        access,
        extensions,
        section,
        instances,
        nodes,
        guides.data ?? [],
        action,
    );
    const matches = searchCommands(commands, term);
    const groups = new Map<string, Result[]>();
    for (const item of matches.slice(0, limit)) {
        const heading = prefix
            ? prefix.label
            : term.trim()
              ? "Results"
              : item.group;
        if (!groups.has(heading)) groups.set(heading, []);
        groups.get(heading)?.push(item);
    }
    const relevant =
        action === "map"
            ? [nodeSource]
            : action
              ? instanceSources
              : [...instanceSources, nodeSource];
    const loading =
        relevant.some((source) => source.loading) ||
        (!action && !!term.trim() && guides.loading);
    const currentAction = actions.find((item) => item.id === action);
    const placeholder =
        action === "map"
            ? "Choose a vNode…"
            : action
              ? "Choose an instance…"
              : "Find a page, instance or action…";

    function search(value: string) {
        setQuery(value);
        setSelected("");
        setLimit(pageSize);
        if (list.current) list.current.scrollTop = 0;
    }

    function choose(action: Action | null) {
        setScope(action);
        search("");
        input.current?.focus();
    }

    function select(command: Result["command"]) {
        switch (command.type) {
            case "open":
                router.push(command.href);
                onClose();
                break;
            case "choose":
                choose(command.action);
                break;
            case "copy":
                if (!navigator.clipboard) {
                    toast.error("Copying requires a secure connection.");
                    break;
                }
                void navigator.clipboard
                    .writeText(command.id)
                    .then(() => toast.success("Instance ID copied"))
                    .catch(() => toast.error("Couldn’t copy the instance ID."));
                onClose();
                break;
            case "power":
                setPower(command.target);
                break;
        }
    }

    if (power) return <PowerConfirmation target={power} onClose={onClose} />;

    return (
        <Dialog title="Search" onClose={onClose}>
            <Command
                className="vertex-command"
                loop
                shouldFilter={false}
                value={selected || matches[0]?.key}
                onValueChange={setSelected}
                label="Panel commands"
            >
                {scope && (
                    <button
                        className="command-back"
                        type="button"
                        onClick={() => choose(null)}
                        onKeyDown={(event) => event.stopPropagation()}
                        aria-label="Back to all commands"
                    >
                        <ArrowLeft size={15} />
                        {currentAction?.label}
                    </button>
                )}
                <CommandInput
                    ref={input}
                    autoFocus
                    placeholder={placeholder}
                    aria-label={placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={120}
                    value={query}
                    onValueChange={search}
                    onKeyDown={(event) => {
                        if (scope && !query && event.key === "Backspace")
                            choose(null);
                    }}
                />
                <CommandList ref={list} aria-label="Search results">
                    {!matches.length && (
                        <div className="command-empty" role="status">
                            {loading ? (
                                <LoaderCircle className="spin" />
                            ) : (
                                <SearchX />
                            )}
                            {loading
                                ? "Searching…"
                                : action
                                  ? "No matching targets available."
                                  : "No results found."}
                        </div>
                    )}
                    {Array.from(groups, ([heading, items]) => (
                        <CommandGroup heading={heading} key={heading}>
                            {items.map((item) => (
                                <CommandItem
                                    key={item.key}
                                    value={item.key}
                                    onSelect={() => select(item.command)}
                                >
                                    <span
                                        className="command-tile"
                                        data-group={item.group}
                                    >
                                        <item.icon />
                                    </span>
                                    <span className="command-label">
                                        {item.label}
                                    </span>
                                    <small>
                                        {item.detail ||
                                            (term.trim() && item.group)}
                                    </small>
                                    {item.command.type === "choose" ? (
                                        <ChevronRight />
                                    ) : (
                                        <CornerDownLeft className="command-return" />
                                    )}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    ))}
                    {matches.length > limit && (
                        <CommandItem
                            value="show-more"
                            onSelect={() => setLimit(limit + pageSize)}
                        >
                            <Plus />
                            Show more results
                        </CommandItem>
                    )}
                    {relevant.map(
                        (source) =>
                            (source.failed || source.hasMore) && (
                                <CommandItem
                                    key={source.label}
                                    value={"more:" + source.label}
                                    disabled={source.loading}
                                    onSelect={source.loadMore}
                                >
                                    {source.failed ? <RefreshCw /> : <Plus />}
                                    {source.failed
                                        ? "Retry loading "
                                        : "Load more "}
                                    {source.label}
                                </CommandItem>
                            ),
                    )}
                    {!action && term.trim() && guides.error && (
                        <CommandItem
                            value="retry-guides"
                            onSelect={guides.refresh}
                        >
                            <RefreshCw />
                            Retry loading guides
                        </CommandItem>
                    )}
                </CommandList>
            </Command>
            <div className="command-footer">
                <span>
                    <kbd>↑</kbd>
                    <kbd>↓</kbd> Move
                </span>
                <span>
                    <kbd>↵</kbd> Select
                </span>
                {loading && (
                    <LoaderCircle
                        className="spin"
                        size={14}
                        aria-label="Searching"
                    />
                )}
                <span>
                    <kbd>esc</kbd> Close
                </span>
            </div>
        </Dialog>
    );
}
