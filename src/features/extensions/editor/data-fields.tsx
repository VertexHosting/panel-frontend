import { useState } from "react";
import { ChevronDown, Eye, Pencil, Check } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Choices } from "@/components/package-editor/fields";
import {
    conditions,
    pageRequests,
    sampleFields,
    variableProblem,
    type Visibility,
} from "./actions";
import type { Page } from "./visual";

export function VariableName({
    page,
    index,
    rename,
}: {
    page: Page;
    index: number;
    rename: (name: string) => void;
}) {
    const block = page.blocks[index];
    const [editing, setEditing] = useState(false);
    if (block.type !== "field" && block.type !== "request") return null;
    const prefix = block.type === "field" ? "inputs." : "";
    const caption =
        block.type === "field" ? "Input variable" : "Save response as";
    return (
        <div className="xb-variable">
            <span>{caption}</span>
            {editing ? (
                <Input
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={caption}
                    maxLength={48}
                    defaultValue={block.name}
                    onFocus={(e) => e.currentTarget.select()}
                    onKeyDown={(e) => {
                        if (e.key === "Escape") {
                            e.preventDefault();
                            e.stopPropagation();
                            e.currentTarget.value = block.name;
                            e.currentTarget.blur();
                        }
                        if (e.key === "Enter") {
                            e.preventDefault();
                            e.currentTarget.blur();
                        }
                    }}
                    onBlur={(e) => {
                        const name = e.currentTarget.value.trim();
                        const problem = variableProblem(page, index, name);
                        if (problem) toast.error(problem);
                        else if (name !== block.name) rename(name);
                        setEditing(false);
                    }}
                />
            ) : (
                <button
                    type="button"
                    aria-label={"Rename " + prefix + block.name}
                    onClick={() => setEditing(true)}
                >
                    <code>{prefix + block.name}</code>
                    <Pencil size={12} />
                </button>
            )}
        </div>
    );
}

export function InsertValues({
    page,
    insert,
    exclude,
    typed = false,
    instanceOnly = false,
    caption = "Insert at cursor",
}: {
    page: Page;
    insert: (token: string) => void;
    exclude?: string;
    typed?: boolean;
    instanceOnly?: boolean;
    caption?: string;
}) {
    const tokens: { name: string; label: string }[] = [];
    if (typed) tokens.push({ name: "value", label: "Typed value" });
    for (const block of instanceOnly ? [] : page.blocks) {
        if (block.type === "field")
            tokens.push({
                name: "inputs." + block.name,
                label: block.label || block.name,
            });
        if (block.type === "request" && block.name !== exclude) {
            const keys = sampleFields(block);
            for (const name of keys.length ? keys : [block.name])
                tokens.push({ name, label: name });
        }
    }
    tokens.push(
        { name: "instance.name", label: "Instance name" },
        { name: "instance.id", label: "Instance ID" },
    );
    const button = (
        { name, label }: { name: string; label: string },
        i: number,
    ) => (
        <button
            key={i}
            type="button"
            title={"{{" + name + "}}"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert("{{" + name + "}}")}
        >
            {label}
        </button>
    );
    return (
        <div className="xb-tokens">
            <small>{caption}</small>
            <div>{tokens.slice(0, 6).map(button)}</div>
            {tokens.length > 6 && (
                <details>
                    <summary>More values</summary>
                    <div>{tokens.slice(6).map(button)}</div>
                </details>
            )}
        </div>
    );
}

export function VisibilityEditor({
    page,
    index,
    set,
}: {
    page: Page;
    index: number;
    set: (next?: Visibility) => void;
}) {
    const block = page.blocks[index];
    const rule = block.visible;
    const sources = pageRequests(page).filter((item) => item !== block);
    if (
        (!sources.length && !rule) ||
        (block.type === "request" && block.trigger === "load")
    )
        return null;
    const source = sources.find((item) => item.name === rule?.source);
    const fields = source
        ? sampleFields(source)
              .map((path) => path.slice(source.name.length + 1))
              .filter(Boolean)
        : [];
    return (
        <details className="xb-fold">
            <summary>
                <Eye size={16} />
                Visibility{" "}
                <span>{rule ? rule.source + " · " + rule.when : "Always"}</span>
                <ChevronDown size={14} />
            </summary>
            <div>
                <Choices
                    label="Show this block"
                    value={rule?.source ?? ""}
                    options={[
                        ["", "Always"],
                        ...(rule && !source
                            ? [[rule.source, "Missing request"]]
                            : []),
                        ...sources.map((item) => [
                            item.name,
                            "Based on " + item.name,
                        ]),
                    ]}
                    set={(source) =>
                        set(
                            source
                                ? {
                                      source,
                                      when: "success",
                                      path: "",
                                      value: "",
                                  }
                                : undefined,
                        )
                    }
                />
                {rule && (
                    <>
                        <Choices
                            label="When"
                            value={rule.when}
                            options={Object.entries(conditions)}
                            set={(when) =>
                                set({
                                    ...rule,
                                    when: when as Visibility["when"],
                                })
                            }
                        />
                        {(rule.when === "equals" || rule.when === "exists") && (
                            <>
                                <Label>
                                    Response field
                                    <Input
                                        placeholder="Entire response"
                                        value={rule.path}
                                        onChange={(e) =>
                                            set({
                                                ...rule,
                                                path: e.target.value,
                                            })
                                        }
                                    />
                                </Label>
                                {fields.length > 0 && (
                                    <div className="xb-tokens">
                                        <div>
                                            {fields.map((path) => (
                                                <button
                                                    type="button"
                                                    aria-pressed={
                                                        path === rule.path
                                                    }
                                                    onClick={() =>
                                                        set({ ...rule, path })
                                                    }
                                                    key={path}
                                                >
                                                    {path}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                        {rule.when === "equals" && (
                            <Label>
                                Equals
                                <Input
                                    placeholder="true"
                                    value={rule.value}
                                    onChange={(e) =>
                                        set({ ...rule, value: e.target.value })
                                    }
                                />
                            </Label>
                        )}
                        <small>
                            <Check size={12} /> Try it shows the rule in action.
                            Edit mode shows every block.
                        </small>
                    </>
                )}
            </div>
        </details>
    );
}
