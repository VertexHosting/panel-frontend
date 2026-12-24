import { useRef, useState } from "react";
import {
    ChevronLeft,
    GripVertical,
    Plus,
    ChevronRight,
    Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { blockTypes, blockTitle } from "./design";
import type { Block } from "./visual";

export function BlockList({
    blocks,
    open,
    move,
    add,
}: {
    blocks: Block[];
    open: (index: number) => void;
    move: (from: number, to: number) => void;
    add: () => void;
}) {
    const dragging = useRef<number | null>(null);
    const [over, setOver] = useState<number>();
    function end() {
        dragging.current = null;
        setOver(undefined);
    }
    return (
        <>
            <div className="xb-row">
                <h3>Page content</h3>
                <span className="xb-dim">
                    {blocks.length} {blocks.length === 1 ? "block" : "blocks"}
                </span>
            </div>
            {!!blocks.length && (
                <ol className="xb-list">
                    {blocks.map((block, i) => {
                        const { label, icon: Icon } = blockTypes[block.type];
                        const title = blockTitle(block);
                        return (
                            <li
                                key={i}
                                data-drop={
                                    over === i && dragging.current !== i
                                        ? dragging.current! < i
                                            ? "below"
                                            : "above"
                                        : undefined
                                }
                                onDragOver={(event) => {
                                    if (dragging.current === null) return;
                                    event.preventDefault();
                                    setOver(i);
                                }}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    if (dragging.current !== null)
                                        move(dragging.current, i);
                                    end();
                                }}
                            >
                                <span
                                    className="xb-grip"
                                    title="Drag to reorder"
                                    draggable
                                    onDragStart={(event) => {
                                        dragging.current = i;
                                        event.dataTransfer.setData(
                                            "text/plain",
                                            label,
                                        );
                                        event.dataTransfer.effectAllowed =
                                            "move";
                                    }}
                                    onDragEnd={end}
                                >
                                    <GripVertical size={15} />
                                </span>
                                <button
                                    type="button"
                                    onClick={() => open(i)}
                                    aria-label={"Edit " + label + " " + (i + 1)}
                                >
                                    <Icon size={16} />
                                    <span>
                                        <strong>{label}</strong>
                                        {title && <small>{title}</small>}
                                    </span>
                                    {block.visible && (
                                        <Eye
                                            size={14}
                                            aria-label="Conditional visibility"
                                        />
                                    )}
                                    <ChevronRight size={14} />
                                </button>
                            </li>
                        );
                    })}
                </ol>
            )}
            {!blocks.length && (
                <p>Add a banner, some text or a button to get started.</p>
            )}
            <Button className="secondary xb-add" onClick={add}>
                <Plus /> Add block
            </Button>
        </>
    );
}

export function BlockPicker({
    add,
    back,
}: {
    add: (kind: Block["type"]) => void;
    back: () => void;
}) {
    return (
        <>
            <div className="xb-row">
                <button type="button" className="xb-back" onClick={back}>
                    <ChevronLeft size={16} /> Add a block
                </button>
            </div>
            <div className="xb-types">
                {(Object.keys(blockTypes) as Block["type"][]).map((type) => {
                    const { label, icon: Icon } = blockTypes[type];
                    return (
                        <button
                            key={type}
                            type="button"
                            data-action={
                                type === "request" ||
                                type === "field" ||
                                undefined
                            }
                            onClick={() => add(type)}
                        >
                            <Icon size={18} />
                            {label}
                        </button>
                    );
                })}
            </div>
        </>
    );
}
