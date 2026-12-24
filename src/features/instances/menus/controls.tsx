"use client";

import { useState, type CSSProperties } from "react";
import { AnimatePresence } from "motion/react";
import { LoaderCircle, Play } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useApiData } from "@/lib/use-api-data";
import { Confirm } from "@/components/dialogs";
import { ErrorNotice } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { scripted, type Item, type Reading, type Setting } from "./types";

async function loadValues(url: string, cancelled: () => boolean) {
    // Skip the discarded first mount in React's development mode.
    await Promise.resolve();
    return cancelled() ? [] : api<Reading[]>(url, "POST");
}

export function Controls({ path, items }: { path: string; items: Item[] }) {
    const getters = items.some((i) => scripted(i.type) && i.type !== "button");
    const values = useApiData<Reading[]>(
        getters ? path + "/values" : null,
        loadValues,
    );
    const readings = new Map(values.data?.map((v) => [v.id, v]));
    return (
        <div>
            {values.error && (
                <ErrorNotice message={values.error} retry={values.refresh} />
            )}
            {items.map((item) => {
                const reading = readings.get(item.id);
                const dynamic = scripted(item.type) && item.type !== "button";
                const color = item.accent_color
                    ? "#" + item.accent_color
                    : undefined;
                return (
                    <div
                        className={"menu-line menu-kind-" + item.type}
                        key={item.id}
                        style={{ "--item-color": color } as CSSProperties}
                    >
                        {item.type === "separator" && <hr />}
                        <div className="menu-caption">
                            {item.name && <strong>{item.name}</strong>}
                            {item.description && (
                                <small>{item.description}</small>
                            )}
                        </div>
                        {dynamic && !reading ? (
                            values.loading ? (
                                <LoaderCircle
                                    className="spin"
                                    size={15}
                                    aria-label="Reading"
                                />
                            ) : (
                                <small>Unavailable</small>
                            )
                        ) : reading?.error ? (
                            <small role="alert">{reading.error}</small>
                        ) : (
                            scripted(item.type) && (
                                <Control
                                    key={item.updated_at}
                                    item={item}
                                    path={path}
                                    initial={reading?.value ?? null}
                                />
                            )
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function Control({
    item,
    path,
    initial,
}: {
    item: Item;
    path: string;
    initial: Setting | null;
}) {
    const [current, setCurrent] = useState(initial);
    const [draft, setDraft] = useState(String(initial ?? ""));
    const [confirm, setConfirm] = useState<{ value?: Setting } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const label = item.name ?? "Control";
    const { min, max, step, choices } = item.options;

    async function execute(value?: Setting) {
        if (busy) return;
        setBusy(true);
        setError("");
        try {
            const result = await api<Reading>(
                path + "/items/" + item.id + "/execute",
                "POST",
                {
                    updated_at: item.updated_at,
                    value,
                    confirmed: !!confirm,
                },
            );
            if (result.error) {
                setError(result.error);
                return;
            }
            setCurrent(result.value);
            setDraft(String(result.value ?? ""));
            toast.success(
                item.type === "button"
                    ? label + " completed"
                    : label + " saved",
            );
        } catch (reason) {
            if (confirm) throw reason;
            setError((reason as Error).message);
        } finally {
            setBusy(false);
        }
    }

    function submit(value?: Setting) {
        if (item.confirm) setConfirm({ value });
        else void execute(value);
    }

    function field() {
        switch (item.type) {
            case "button":
                return (
                    <Button
                        disabled={busy}
                        variant={item.destructive ? "destructive" : "secondary"}
                        aria-label={"Run " + label}
                        onClick={() => submit()}
                    >
                        <Play /> Run
                    </Button>
                );
            case "bool":
                return (
                    <Switch
                        checked={current === true}
                        disabled={busy}
                        aria-label={label}
                        onCheckedChange={submit}
                    />
                );
            case "select":
                return (
                    <NativeSelect
                        value={String(current)}
                        aria-label={label}
                        disabled={busy}
                        onChange={(e) => submit(e.target.value)}
                    >
                        {choices?.map((choice, i) => (
                            <option key={i} value={choice}>
                                {choice}
                            </option>
                        ))}
                    </NativeSelect>
                );
            case "badge":
                return (
                    <output className="menu-badge">{String(current)}</output>
                );
            case "progress":
                return (
                    <div className="menu-meter">
                        <progress
                            aria-label={label}
                            value={Number(current)}
                            max={100}
                        />
                        {current}%
                    </div>
                );
            case "readonly":
                return <output>{String(current)}</output>;
            case "input_int":
            case "input_str":
            case "slider":
                return (
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            submit(
                                item.type === "input_str"
                                    ? draft
                                    : Number(draft),
                            );
                        }}
                    >
                        {item.type === "slider" ? (
                            <>
                                <input
                                    type="range"
                                    min={min ?? 0}
                                    max={max ?? 100}
                                    step={step ?? 1}
                                    aria-label={label}
                                    value={draft}
                                    disabled={busy}
                                    onChange={(e) => setDraft(e.target.value)}
                                />
                                <output>{draft}</output>
                            </>
                        ) : (
                            <Input
                                aria-label={label}
                                disabled={busy}
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                autoComplete="off"
                                {...(item.type === "input_int"
                                    ? {
                                          type: "number",
                                          min,
                                          max,
                                          step: step ?? 1,
                                          required: true,
                                      }
                                    : { type: "text" })}
                            />
                        )}
                        <Button
                            type="submit"
                            disabled={busy || draft === String(current)}
                        >
                            Save
                        </Button>
                    </form>
                );
        }
    }

    return (
        <div className="menu-control">
            {busy && (
                <LoaderCircle className="spin" size={16} aria-label="Running" />
            )}
            {field()}
            {error && <small role="alert">{error}</small>}
            <AnimatePresence>
                {confirm && (
                    <Confirm
                        title={label + "?"}
                        description={
                            item.confirmation_msg ??
                            (item.type === "button"
                                ? "Run this action on the instance?"
                                : "Apply this change to the instance?")
                        }
                        tone={item.destructive ? "danger" : "primary"}
                        action={item.type === "button" ? "Run" : "Apply"}
                        confirmation={item.destructive ? label : undefined}
                        onConfirm={() => execute(confirm.value)}
                        onClose={() => setConfirm(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
