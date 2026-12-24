import { useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/dialogs";
import { Text, Choices } from "@/components/package-editor/fields";
import type { Manifest } from "./package";

type Slot = Manifest["slots"][number];
type Fields = { model: Manifest; change: (patch: Partial<Manifest>) => void };
type Builder = Fields & { html: string[] };

export function Details({ model, change }: Fields) {
    return (
        <>
            <div className="pe-section">
                <h2>Package details</h2>
                <Text
                    label="Extension name"
                    hint="Billing"
                    value={model.name}
                    set={(name) => change({ name })}
                />
                <div className="pe-grid">
                    <Text
                        label="Extension ID"
                        hint="vertex.billing"
                        value={model.id}
                        set={(id) => change({ id })}
                    />
                    <Text
                        label="Version"
                        hint="1.0.0"
                        value={model.version}
                        set={(version) => change({ version })}
                    />
                </div>
                <small>
                    Use a unique ID with lowercase letters, digits, dots or
                    dashes. Changing it creates a separate installation.
                </small>
            </div>
            <div className="pe-section">
                <h3>How this extension fits in</h3>
                <small>
                    Pages open HTML files from <code>dist/</code>. Placements
                    add links to those pages or embed a card on the instance
                    overview. Edit the files and use Preview to try them
                    together.
                </small>
                <small>
                    New installations start disabled. Set up access and any
                    backend connection in Extensions after installing.
                </small>
            </div>
        </>
    );
}

function RowControls<T>({
    index,
    items,
    set,
    remove,
    label,
}: {
    index: number;
    items: T[];
    set: (items: T[]) => void;
    remove: () => void;
    label: string;
}) {
    function move(step: number) {
        const next = items.slice();
        next.splice(index + step, 0, ...next.splice(index, 1));
        set(next);
    }
    return (
        <div className="pe-actions">
            <Button
                className="icon-button"
                size="icon"
                aria-label={"Move " + label + " up"}
                onClick={() => move(-1)}
                disabled={!index}
            >
                <ArrowUp />
            </Button>
            <Button
                className="icon-button"
                size="icon"
                aria-label={"Move " + label + " down"}
                onClick={() => move(1)}
                disabled={index === items.length - 1}
            >
                <ArrowDown />
            </Button>
            <Button
                className="icon-button"
                size="icon"
                aria-label={"Remove " + label}
                onClick={remove}
            >
                <Trash2 />
            </Button>
        </div>
    );
}

function selection(value: string, choices: string[][], prompt: string) {
    return choices.some(([id]) => id === value)
        ? choices
        : [[value, value ? "Missing · " + value : prompt], ...choices];
}
function HtmlEntry({
    html,
    value,
    set,
}: {
    html: string[];
    value: string;
    set: (v: string) => void;
}) {
    return (
        <Choices
            label="HTML file"
            value={value}
            set={set}
            options={selection(
                value,
                html.map((path) => [path, path]),
                html.length ? "Choose a file" : "Add HTML in Files",
            )}
        />
    );
}

export function Pages({ model, change, html }: Builder) {
    const { pages, slots } = model;
    const [removing, setRemoving] = useState<number>();
    // While typing "home-2" the ID may temporarily equal another page's "home".
    // Remember which placements belonged to this page at the start of the edit.
    const linked = useRef(new Set<number>());
    function add() {
        let n = pages.length + 1;
        while (pages.some((p) => p.id === "page-" + n)) n++;
        change({
            pages: [
                ...pages,
                { title: "Page " + n, id: "page-" + n, entry: html[0] ?? "" },
            ],
        });
    }
    function remove(index: number) {
        const id = pages[index].id;
        change({
            pages: pages.filter((_, i) => i !== index),
            slots: slots.filter((s) => !("page" in s) || s.page !== id),
        });
        setRemoving(undefined);
    }
    return (
        <>
            <div className="pe-section">
                <div className="pe-bar">
                    <h2>Pages</h2>
                    <Button className="secondary" onClick={add}>
                        <Plus /> Add page
                    </Button>
                </div>
                <small>
                    Each page needs a unique ID. Pages can share an HTML file
                    and use <code>context.page</code> to decide what to show.
                </small>
            </div>
            {pages.map((p, i) => {
                function patch(update: Partial<typeof p>) {
                    const next = pages.map((value, j) =>
                        j === i ? { ...value, ...update } : value,
                    );
                    const id = update.id;
                    if (id === undefined) return change({ pages: next });
                    change({
                        pages: next,
                        slots: slots.map((s, index) =>
                            "page" in s && linked.current.has(index)
                                ? { ...s, page: id }
                                : s,
                        ),
                    });
                }
                return (
                    <div className="pe-section" key={i}>
                        <div className="pe-bar">
                            <h3>{p.title || "Untitled page"}</h3>
                            <RowControls
                                index={i}
                                label={p.title}
                                items={pages}
                                set={(pages) => change({ pages })}
                                remove={() => setRemoving(i)}
                            />
                        </div>
                        <div className="pe-grid">
                            <Text
                                label="Title"
                                value={p.title}
                                hint="Invoices"
                                set={(title) => patch({ title })}
                            />
                            <Label>
                                Page ID
                                <Input
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={p.id}
                                    placeholder="invoices"
                                    onFocus={() => {
                                        linked.current.clear();
                                        slots.forEach((slot, index) => {
                                            if (
                                                "page" in slot &&
                                                slot.page === p.id
                                            )
                                                linked.current.add(index);
                                        });
                                    }}
                                    onChange={(event) =>
                                        patch({ id: event.target.value })
                                    }
                                />
                            </Label>
                            <HtmlEntry
                                html={html}
                                value={p.entry}
                                set={(entry) => patch({ entry })}
                            />
                        </div>
                        <small>
                            /extensions/{model.id}/{p.id}
                        </small>
                    </div>
                );
            })}
            <AnimatePresence>
                {removing !== undefined && (
                    <Confirm
                        title="Remove page?"
                        description="This also removes its sidebar and action links. The HTML file stays in the package."
                        action="Remove page"
                        onClose={() => setRemoving(undefined)}
                        onConfirm={() => remove(removing)}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

const placements = {
    "workspace.navigation": "Workspace sidebar",
    "instance.actions": "Instance actions",
    "instance.overview": "Instance overview",
};
export function Placements({ model, change, html }: Builder) {
    const { pages, slots } = model;
    const choices = pages.map((p) => [p.id, p.title + " · " + p.id]);
    function create(slot: Slot["slot"], index?: number): Slot {
        const old = index === undefined ? undefined : slots[index];
        const title = old && ("title" in old ? old.title : old.label);
        if (slot === "instance.overview")
            return { slot, title: title ?? model.name, entry: html[0] ?? "" };
        const available = pages.filter(
            (p) =>
                !slots.some(
                    (s, i) =>
                        i !== index &&
                        s.slot === slot &&
                        "page" in s &&
                        s.page === p.id,
                ),
        );
        const page =
            available.find((p) => old && "page" in old && p.id === old.page) ??
            available[0];
        return {
            slot,
            label: title ?? page?.title ?? model.name,
            page: page?.id ?? "",
        };
    }
    function add() {
        let next = create("workspace.navigation");
        if ("page" in next && !next.page) next = create("instance.actions");
        if ("page" in next && !next.page) next = create("instance.overview");
        change({ slots: [...slots, next] });
    }
    return (
        <>
            <div className="pe-section">
                <div className="pe-bar">
                    <h2>Placements</h2>
                    <Button className="secondary" onClick={add}>
                        <Plus /> Add placement
                    </Button>
                </div>
                <small>
                    Sidebar links open a page in the workspace. Instance actions
                    open it with the selected instance. Overview cards display
                    HTML directly on that instance.
                </small>
            </div>
            {slots.map((s, i) => {
                const set = (value: Slot) =>
                    change({
                        slots: slots.map((item, j) => (i === j ? value : item)),
                    });
                return (
                    <div className="pe-section" key={i}>
                        <div className="pe-bar">
                            <h3>{placements[s.slot]}</h3>
                            <RowControls
                                items={slots}
                                index={i}
                                label={"placement " + (i + 1)}
                                set={(slots) => change({ slots })}
                                remove={() =>
                                    change({
                                        slots: slots.filter((_, j) => i !== j),
                                    })
                                }
                            />
                        </div>
                        <div className="pe-grid">
                            <Choices
                                label="Location"
                                value={s.slot}
                                options={Object.entries(placements)}
                                set={(slot) =>
                                    set(create(slot as Slot["slot"], i))
                                }
                            />
                            {s.slot === "instance.overview" ? (
                                <>
                                    <Text
                                        label="Card title"
                                        value={s.title}
                                        set={(title) => set({ ...s, title })}
                                    />
                                    <HtmlEntry
                                        html={html}
                                        value={s.entry}
                                        set={(entry) => set({ ...s, entry })}
                                    />
                                </>
                            ) : (
                                <>
                                    <Text
                                        label="Link label"
                                        value={s.label}
                                        set={(label) => set({ ...s, label })}
                                    />
                                    <Choices
                                        label="Page"
                                        value={s.page}
                                        options={selection(
                                            s.page,
                                            choices,
                                            "Choose a page",
                                        )}
                                        set={(page) => set({ ...s, page })}
                                    />
                                </>
                            )}
                        </div>
                    </div>
                );
            })}
        </>
    );
}
