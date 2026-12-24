import { useRef } from "react";
import {
    ArrowDown,
    ArrowUp,
    ChevronLeft,
    Copy,
    ImagePlus,
    Plus,
    Trash2,
    Check,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RequestEditor } from "./request-editor";
import { InsertValues, VariableName, VisibilityEditor } from "./data-fields";
import { Choices, Toggle, Text } from "@/components/package-editor/fields";
import { blockTypes, icons } from "./design";
import { maxBytes, type Entry } from "./package";
import type { Block, Page } from "./visual";

type BlockEditorProps = {
    pages: Page[];
    page: Page;
    index: number;
    update: (next: Block, asset?: Entry) => void;
    back: () => void;
    remove: () => void;
    duplicate: () => void;
    createTarget: () => void;
    move: (to: number) => void;
};

export function BlockEditor({
    pages,
    page,
    index,
    update,
    back,
    remove,
    duplicate,
    createTarget,
    move,
}: BlockEditorProps) {
    const block = page.blocks[index];
    const focused = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
    const label = blockTypes[block.type].label;
    function insert(token: string) {
        const field = focused.current;
        if (!field || !field.isConnected) return;
        const key = field.name;
        const start = field.selectionStart ?? field.value.length;
        const end = field.selectionEnd ?? field.value.length;
        const next =
            field.value.slice(0, start) + token + field.value.slice(end);
        update({ ...block, [key]: next });
        field.focus();
        requestAnimationFrame(() =>
            field.setSelectionRange(start + token.length, start + token.length),
        );
    }
    function field(
        key: "title" | "text" | "label" | "alt",
        title: string,
        multi = false,
    ) {
        if (!(key in block)) return null;
        const Field = multi ? Textarea : Input;
        return (
            <Label>
                {title}
                <Field
                    ref={(
                        node: HTMLInputElement | HTMLTextAreaElement | null,
                    ) => {
                        if (node && !focused.current?.isConnected)
                            focused.current = node;
                    }}
                    autoComplete="off"
                    aria-label={title}
                    name={key}
                    onFocus={(event) => (focused.current = event.target)}
                    value={
                        (block as Partial<Record<typeof key, string>>)[key] ??
                        ""
                    }
                    onChange={(event) =>
                        update({ ...block, [key]: event.target.value })
                    }
                />
            </Label>
        );
    }
    function image(file: File) {
        if (block.type !== "image") return;
        const types: Record<string, string> = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp",
        };
        const ext = types[file.type];
        if (!ext || !file.size || file.size > maxBytes)
            return toast.error("Choose a PNG, JPEG or WebP under 10 MB.");
        const path =
            "images/visual-" +
            Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) =>
                n.toString(16),
            ).join("-") +
            "." +
            ext;
        update({ ...block, path }, { path, data: file });
    }
    const tokenFields = ![
        "image",
        "instance",
        "divider",
        "request",
        "field",
    ].includes(block.type);
    return (
        <>
            <div className="xb-row">
                <button type="button" className="xb-back" onClick={back}>
                    <ChevronLeft size={16} />
                    {label}
                </button>
                <div className="xb-small-actions">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Move up"
                        title="Move up"
                        disabled={!index}
                        onClick={() => move(index - 1)}
                    >
                        <ArrowUp />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Move down"
                        title="Move down"
                        disabled={index === page.blocks.length - 1}
                        onClick={() => move(index + 1)}
                    >
                        <ArrowDown />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Duplicate block"
                        title="Duplicate block"
                        onClick={duplicate}
                    >
                        <Copy />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Remove block"
                        title="Remove block"
                        onClick={remove}
                    >
                        <Trash2 />
                    </Button>
                </div>
            </div>
            {block.type === "request" && (
                <RequestEditor
                    page={page}
                    index={index}
                    block={block}
                    update={update}
                />
            )}
            {block.type === "field" && (
                <>
                    <Text
                        label="Input label"
                        value={block.label}
                        set={(label) => update({ ...block, label })}
                    />
                    <Text
                        label="Placeholder"
                        value={block.placeholder}
                        set={(placeholder) => update({ ...block, placeholder })}
                    />
                    <Toggle
                        label="Required"
                        value={block.required}
                        set={(required) => update({ ...block, required })}
                    />
                    <VariableName
                        page={page}
                        index={index}
                        rename={(name) => update({ ...block, name })}
                    />
                    <p>
                        Use {"{{inputs." + block.name + "}}"} in a request path
                        or JSON body to send this field. Add an HTTP request
                        with a button to submit it.
                    </p>
                </>
            )}
            {block.type === "hero" && (
                <div className="xb-icon-grid">
                    {(Object.keys(icons) as (keyof typeof icons)[]).map(
                        (name) => {
                            const Icon = icons[name];
                            return (
                                <button
                                    key={name}
                                    type="button"
                                    aria-label={name + " icon"}
                                    title={name}
                                    aria-pressed={name === block.icon}
                                    onClick={() =>
                                        update({ ...block, icon: name })
                                    }
                                >
                                    <Icon size={17} />
                                </button>
                            );
                        },
                    )}
                </div>
            )}
            {block.type === "notice" && (
                <Choices
                    label="Style"
                    value={block.tone}
                    options={[
                        ["info", "Information"],
                        ["success", "Success"],
                        ["warning", "Warning"],
                        ["danger", "Important"],
                    ]}
                    set={(tone) =>
                        update({ ...block, tone: tone as typeof block.tone })
                    }
                />
            )}
            {field("title", block.type === "faq" ? "Question" : "Title")}
            {tokenFields &&
                field(
                    "label",
                    block.type === "button" ? "Button text" : "Label",
                )}
            {field(
                "text",
                block.type === "faq"
                    ? "Answer"
                    : block.type === "snippet"
                      ? "Value to copy"
                      : block.type === "hero"
                        ? "Subtitle"
                        : "Text",
                block.type !== "heading" && block.type !== "check",
            )}
            {block.type === "button" && (
                <>
                    <Choices
                        label="Opens page"
                        value={block.target}
                        set={(target) => update({ ...block, target })}
                        options={[
                            ...(!pages.some((p) => p.id === block.target)
                                ? [["", "Choose a page"]]
                                : []),
                            ...pages
                                .filter(
                                    (p) =>
                                        p.id !== page.id ||
                                        block.target === p.id,
                                )
                                .map((p) => [p.id, p.title || "Untitled page"]),
                        ]}
                    />
                    <button
                        className="xb-link"
                        type="button"
                        onClick={createTarget}
                    >
                        <Plus size={14} /> Create a linked page
                    </button>
                </>
            )}
            {block.type === "instance" && (
                <p>
                    Shows the current instance name and ID. Open this page from
                    an instance action or overview card to provide them.
                </p>
            )}
            {block.type === "check" && (
                <p>Checks reset each time someone opens the page.</p>
            )}
            {block.type === "divider" && (
                <p>
                    A fine line between two sections. Use the arrows above to
                    move it.
                </p>
            )}
            {block.type === "image" && (
                <>
                    <Label className="xb-image">
                        <ImagePlus size={20} />
                        {block.path ? "Replace image" : "Choose image"}
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = "";
                                if (file) image(file);
                            }}
                        />
                    </Label>
                    {field("alt", "Image description")}
                    <p>
                        PNG, JPEG or WebP. The image is included in the exported
                        extension.
                    </p>
                </>
            )}
            {tokenFields && <InsertValues page={page} insert={insert} />}
            {tokenFields && page.sidebar && (
                <small>
                    Use an instance action or overview card to show the server
                    name and ID.
                </small>
            )}
            <VisibilityEditor
                page={page}
                index={index}
                set={(visible) => {
                    const next = { ...block };
                    if (visible) next.visible = visible;
                    else delete next.visible;
                    update(next);
                }}
            />
            <Button className="secondary" onClick={back}>
                <Check /> Done
            </Button>
        </>
    );
}
