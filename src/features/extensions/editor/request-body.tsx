import { useRef, useState } from "react";
import { Braces, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { RequestBlock } from "./actions";
import type { Page } from "./visual";
import { InsertValues } from "./data-fields";

function flatBody(text: string) {
    if (!text.trim()) return [];
    try {
        const data = JSON.parse(text);
        if (
            data &&
            typeof data === "object" &&
            !Array.isArray(data) &&
            Object.values(data).every((v) => typeof v === "string")
        )
            return Object.entries(data) as [string, string][];
    } catch {
        /* Keep the raw editor open while typing JSON. */
    }
    return null;
}

export function RequestBody({
    page,
    block,
    set,
}: {
    page: Page;
    block: RequestBlock;
    set: (body: string) => void;
}) {
    const [raw, setRaw] = useState(false);
    const editor = useRef<HTMLTextAreaElement>(null);
    const entries = flatBody(block.body);
    const json = raw || !entries;
    function save(fields: [string, string][]) {
        set(
            fields.length
                ? JSON.stringify(Object.fromEntries(fields), null, 2)
                : "",
        );
    }
    function add(token: string) {
        if (json) {
            const field = editor.current;
            if (!field) return;
            const start = field.selectionStart;
            set(
                block.body.slice(0, start) +
                    token +
                    block.body.slice(field.selectionEnd),
            );
            field.focus();
            requestAnimationFrame(() =>
                field.setSelectionRange(
                    start + token.length,
                    start + token.length,
                ),
            );
            return;
        }
        const path = token.slice(2, -2);
        if (entries.some(([, v]) => v === token)) return;
        const base = path.startsWith("instance.")
            ? path.replace(".", "_")
            : path.split(".").at(-1)!;
        let name = base;
        let n = 2;
        while (entries.some(([key]) => key === name)) name = base + n++;
        save([...entries, [name, token]]);
    }
    return (
        <div className="xb-body-data">
            <div className="xb-row">
                <h3>Request body</h3>
                <button
                    type="button"
                    className="xb-link"
                    disabled={!entries}
                    onClick={() => setRaw(!raw)}
                >
                    <Braces size={14} />
                    {json ? "Fields" : "Edit JSON"}
                </button>
            </div>
            {json ? (
                <Textarea
                    ref={editor}
                    className="xb-json"
                    aria-label="JSON body"
                    autoComplete="off"
                    spellCheck={false}
                    rows={5}
                    placeholder={'{\n  "message": "{{inputs.message}}"\n}'}
                    value={block.body}
                    onChange={(e) => set(e.target.value)}
                />
            ) : (
                entries.map(([key, value], i) => (
                    <div className="xb-body-row" key={i}>
                        <Input
                            aria-label={"JSON field " + (i + 1)}
                            value={key}
                            autoComplete="off"
                            onChange={(e) => {
                                const next = e.target.value;
                                if (
                                    !entries.some(
                                        ([k], index) =>
                                            index !== i && k === next,
                                    )
                                )
                                    save(
                                        entries.map((pair, index) =>
                                            index === i ? [next, value] : pair,
                                        ),
                                    );
                            }}
                        />
                        <code>{value}</code>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={"Remove field " + key}
                            onClick={() =>
                                save(entries.filter((_, index) => index !== i))
                            }
                        >
                            <X />
                        </Button>
                    </div>
                ))
            )}
            <InsertValues
                page={page}
                exclude={block.name}
                insert={add}
                caption={
                    json
                        ? "Insert into a quoted value"
                        : "Choose values to send as JSON, or leave empty."
                }
            />
            {!json && !page.blocks.some((b) => b.type === "field") && (
                <small>
                    Add a Text input block to collect a value from the user.
                </small>
            )}
        </div>
    );
}
