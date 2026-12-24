import { useRef, type ReactNode } from "react";
import {
    ArrowDownToLine,
    Braces,
    ChevronDown,
    CircleAlert,
    LoaderCircle,
    MousePointerClick,
    Plus,
    SlidersHorizontal,
    TextCursorInput,
    Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Toggle, Text } from "@/components/package-editor/fields";
import { RequestBody } from "./request-body";
import { InsertValues, VariableName } from "./data-fields";
import {
    methods,
    sampleFields,
    actionIssue,
    type RequestBlock,
} from "./actions";
import type { Block, Page } from "./visual";

type Request = Extract<Block, { type: "request" }>;
const triggers = [
    { id: "click", icon: MousePointerClick, title: "Button" },
    { id: "load", icon: ArrowDownToLine, title: "Page load" },
    { id: "input", icon: TextCursorInput, title: "Typing" },
] as const;

function Options({
    title,
    summary,
    children,
    icon,
}: {
    title: string;
    summary?: string;
    children: ReactNode;
    icon: ReactNode;
}) {
    return (
        <details className="xb-fold">
            <summary>
                {icon}
                {title}
                <span>{summary}</span>
                <ChevronDown size={14} />
            </summary>
            <div>{children}</div>
        </details>
    );
}

export function RequestEditor({
    page,
    index,
    block,
    update,
}: {
    page: Page;
    index: number;
    block: Request;
    update: (next: Request) => void;
}) {
    const path = useRef<HTMLInputElement>(null);
    const result = useRef<HTMLInputElement>(null);
    const fields = sampleFields(block);
    const problem = actionIssue(page, index);
    const writes = block.method !== "GET";
    const typing = block.trigger === "input";
    function change(next: Partial<RequestBlock>) {
        update({ ...block, ...next });
    }
    function insert(key: "path" | "result", token: string) {
        const field = { path, result }[key].current;
        if (!field) return;
        const text = field.value;
        const singleField =
            key === "result" && /^\{\{\s*[\w.-]+\s*\}\}$/.test(text);
        const start = singleField ? 0 : (field.selectionStart ?? text.length);
        const end = singleField
            ? text.length
            : (field.selectionEnd ?? text.length);
        change({ [key]: text.slice(0, start) + token + text.slice(end) });
        field.focus();
        requestAnimationFrame(() =>
            field.setSelectionRange(start + token.length, start + token.length),
        );
    }
    function method(next: Request["method"]) {
        const before = block.method;
        if (
            next === "GET" &&
            block.body.trim() &&
            !window.confirm(
                "Switch to GET and remove the current request body?",
            )
        )
            return;
        const wasSearch =
            block.trigger === "input" && block.path === "/search?q={{value}}";
        const defaultText = [
            "Check status",
            "Search",
            "Submit",
            "Delete",
        ].includes(block.label);
        const defaultLabel =
            next === "DELETE"
                ? "Delete"
                : next === "GET"
                  ? "Check status"
                  : "Submit";
        change({
            method: next,
            label: defaultText ? defaultLabel : block.label,
            path: wasSearch ? "/status" : block.path,
            trigger: next === "GET" ? block.trigger : "click",
            body: next === "GET" ? "" : block.body,
            confirm:
                next === "DELETE" && !block.confirm
                    ? "Delete this item?"
                    : before === "DELETE" &&
                        block.confirm === "Delete this item?"
                      ? ""
                      : block.confirm,
        });
    }
    function trigger(next: Request["trigger"]) {
        if (block.trigger === next) return;
        const example =
            block.path === "/status" || block.path === "/search?q={{value}}";
        const defaultLabel =
            block.label === "Check status" || block.label === "Search";
        const { visible, ...rest } = block;
        update({
            ...rest,
            trigger: next,
            ...(next !== "load" && visible ? { visible } : {}),
            label: defaultLabel
                ? next === "input"
                    ? "Search"
                    : "Check status"
                : block.label,
            path: example
                ? next === "input"
                    ? "/search?q={{value}}"
                    : "/status"
                : block.path,
        });
    }
    function editHeader(index: number, key: "name" | "value", value: string) {
        change({
            headers: block.headers.map((header, i) =>
                i === index ? { ...header, [key]: value } : header,
            ),
        });
    }
    return (
        <div className="xb-request-form">
            <div
                className="xb-trigger"
                role="group"
                aria-label="Run request on"
            >
                {triggers.map(({ id, icon: Icon, title }) => (
                    <button
                        type="button"
                        key={id}
                        disabled={writes && id !== "click"}
                        aria-pressed={block.trigger === id}
                        onClick={() => trigger(id)}
                    >
                        <Icon size={17} />
                        {title}
                    </button>
                ))}
            </div>
            <small>
                {writes
                    ? "Changes require a button click. Use GET for automatic requests."
                    : typing
                      ? "Search after a short pause. The typed value goes in the path."
                      : block.trigger === "load"
                        ? "Fetch once when this page opens."
                        : "Send a request when someone presses the button."}
            </small>
            {block.trigger !== "load" && (
                <Text
                    label={typing ? "Input label" : "Button text"}
                    value={block.label}
                    set={(label) => change({ label })}
                />
            )}
            {typing && (
                <Text
                    label="Placeholder"
                    value={block.placeholder}
                    set={(placeholder) => change({ placeholder })}
                />
            )}
            <div className="xb-endpoint">
                <Label>
                    Method
                    <NativeSelect
                        aria-label="HTTP method"
                        value={block.method}
                        onChange={(e) =>
                            method(e.target.value as Request["method"])
                        }
                    >
                        {methods.map((value) => (
                            <option key={value}>{value}</option>
                        ))}
                    </NativeSelect>
                </Label>
                <Label>
                    Path
                    <Input
                        ref={path}
                        aria-label="Request path"
                        autoComplete="off"
                        spellCheck={false}
                        value={block.path}
                        placeholder="/status"
                        onChange={(e) => change({ path: e.target.value })}
                    />
                </Label>
            </div>
            <small>
                Relative to the backend you connect after installation.
            </small>
            {page.sidebar &&
                [
                    block.path,
                    block.body,
                    ...block.headers.map((h) => h.value),
                ].some((text) => /\{\{\s*instance\./.test(text)) && (
                    <small className="xb-issue">
                        This request needs an instance. Under Placement, choose
                        Instance action or Overview card. Switch the preview to
                        Web server to try it.
                    </small>
                )}
            <InsertValues
                page={page}
                typed={typing}
                instanceOnly={block.trigger === "load"}
                exclude={block.name}
                insert={(token) => insert("path", token)}
            />
            {writes && (
                <>
                    <RequestBody
                        page={page}
                        block={block}
                        set={(body) => change({ body })}
                    />
                    <Text
                        label={
                            block.method === "DELETE"
                                ? "Confirm before deleting"
                                : "Ask for confirmation (optional)"
                        }
                        hint="Continue with this change?"
                        value={block.confirm}
                        set={(confirm) => change({ confirm })}
                    />
                </>
            )}
            <div className="xb-response">
                <div className="xb-row">
                    <h3>Response</h3>
                    <span className="xb-sample">Sample data</span>
                </div>
                <VariableName
                    page={page}
                    index={index}
                    rename={(name) => change({ name })}
                />
                <Label>
                    Show after success
                    <Input
                        aria-label="Success message"
                        ref={result}
                        autoComplete="off"
                        placeholder="Leave blank to show nothing"
                        value={block.result}
                        onChange={(e) => change({ result: e.target.value })}
                    />
                </Label>
                <div className="xb-tokens">
                    <small>
                        Choose a field to display or write a custom message.
                    </small>
                    <div>
                        {(fields.length ? fields : [block.name]).map((key) => (
                            <button
                                type="button"
                                key={key}
                                aria-pressed={
                                    block.result === "{{" + key + "}}"
                                }
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() =>
                                    insert("result", "{{" + key + "}}")
                                }
                            >
                                {key}
                            </button>
                        ))}
                    </div>
                </div>
                <Options
                    icon={<Braces size={16} />}
                    title="Sample response"
                    summary="JSON"
                >
                    <Label>
                        Example JSON
                        <Textarea
                            aria-label="Example JSON"
                            rows={5}
                            spellCheck={false}
                            autoComplete="off"
                            className="xb-json"
                            placeholder={'{ "message": "Ready" }'}
                            value={block.sample}
                            onChange={(e) => change({ sample: e.target.value })}
                        />
                    </Label>
                    <small>
                        Paste a fictional response to make fields available in
                        the editor. Samples are included in the exported file.
                    </small>
                </Options>
            </div>
            <Options
                icon={<LoaderCircle size={16} />}
                title="Loading and errors"
            >
                <Text
                    label="While waiting"
                    value={block.loading}
                    set={(loading) => change({ loading })}
                />
                <Text
                    label="If it fails"
                    value={block.error}
                    set={(error) => change({ error })}
                />
            </Options>
            <Options
                icon={<SlidersHorizontal size={16} />}
                title="Headers and sign-in"
                summary={
                    block.authorize
                        ? "Signed in"
                        : block.headers.length
                          ? String(block.headers.length)
                          : ""
                }
            >
                <Toggle
                    label="Send a vPanel sign-in code"
                    value={block.authorize}
                    set={(authorize) => change({ authorize })}
                />
                {block.authorize && (
                    <small>
                        Your backend must exchange the one-time code in{" "}
                        <code>X-vPanel-Code</code> with vPanel and check access.
                    </small>
                )}
                <small>
                    Anyone can read the package. Keep tokens, API keys and
                    private data on your backend.
                </small>
                {block.headers.map((header, i) => (
                    <div className="xb-header-pair" key={i}>
                        <Input
                            autoComplete="off"
                            aria-label={"Header name " + (i + 1)}
                            value={header.name}
                            placeholder="X-Region"
                            onChange={(e) =>
                                editHeader(i, "name", e.target.value)
                            }
                        />
                        <Input
                            autoComplete="off"
                            aria-label={"Header value " + (i + 1)}
                            value={header.value}
                            placeholder="eu"
                            onChange={(e) =>
                                editHeader(i, "value", e.target.value)
                            }
                        />
                        <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={"Remove header " + (i + 1)}
                            onClick={() =>
                                change({
                                    headers: block.headers.filter(
                                        (_, n) => n !== i,
                                    ),
                                })
                            }
                        >
                            <Trash2 />
                        </Button>
                    </div>
                ))}
                <button
                    type="button"
                    className="xb-link"
                    onClick={() =>
                        change({
                            headers: [
                                ...block.headers,
                                { name: "", value: "" },
                            ],
                        })
                    }
                >
                    <Plus size={14} />
                    Add header
                </button>
            </Options>
            {problem && (
                <p className="xb-issue" role="alert">
                    <CircleAlert size={14} /> {problem}
                </p>
            )}
        </div>
    );
}
