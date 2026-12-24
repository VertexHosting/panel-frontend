import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Choices,
    Integer,
    Remove,
    Text,
    Toggle,
} from "@/components/package-editor/fields";
import { rename, uniqueKey, type FormProps } from "./environment";
import type { Variable } from "./package";

export function Variables({ model, change }: FormProps) {
    const variables = model.variables ?? {};
    const update = (next: Record<string, Variable>) =>
        change({ variables: Object.keys(next).length ? next : undefined });
    return (
        <>
            <div className="pe-section">
                <div className="pe-bar">
                    <h2>Variables</h2>
                    <Button
                        className="secondary"
                        disabled={Object.keys(variables).length >= 128}
                        onClick={() =>
                            update({
                                ...variables,
                                [uniqueKey(variables, "VAR")]: {
                                    name: "",
                                    type: "string",
                                },
                            })
                        }
                    >
                        <Plus />
                        Add variable
                    </Button>
                </div>
                <p className="muted">
                    Use <code>{"$" + "{PORT}"}</code> in arguments or
                    environment values. Variables are also passed to the
                    installer as environment variables. Leave out a default to
                    require a value during setup.
                </p>
            </div>
            {Object.entries(variables).map(([key, v], i) => {
                const set = (patch: Partial<Variable>) =>
                    update({ ...variables, [key]: { ...v, ...patch } });
                const initial =
                    v.type === "integer"
                        ? 0n
                        : v.type === "boolean"
                          ? false
                          : "";
                const editable = v.editable !== false;
                const field = (
                    label: string,
                    value: Variable["default"],
                    onChange: (value: Variable["default"]) => void,
                ) =>
                    v.type === "boolean" ? (
                        <Choices
                            label={label}
                            options={[
                                ["true", "True"],
                                ["false", "False"],
                            ]}
                            value={String(value)}
                            set={(v) => onChange(v === "true")}
                        />
                    ) : v.type === "integer" ? (
                        <Integer
                            label={label}
                            value={value as bigint}
                            set={onChange}
                        />
                    ) : (
                        <Text
                            label={label}
                            value={String(value ?? "")}
                            set={onChange}
                        />
                    );
                return (
                    <section className="pe-section" key={i}>
                        <div className="pe-bar">
                            <h3>{key || "Variable"}</h3>
                            <Remove
                                label="Remove variable"
                                run={() =>
                                    update(
                                        Object.fromEntries(
                                            Object.entries(variables).filter(
                                                ([k]) => k !== key,
                                            ),
                                        ),
                                    )
                                }
                            />
                        </div>
                        <div className="pe-grid">
                            <Text
                                label="Key"
                                value={key}
                                hint="PORT"
                                set={(next) =>
                                    update(rename(variables, key, next))
                                }
                            />
                            <Text
                                label="Display name"
                                value={v.name}
                                hint="Listening port"
                                set={(name) => set({ name })}
                            />
                        </div>
                        <Text
                            label="Description"
                            value={v.description}
                            hint="How is this value used?"
                            set={(x) => set({ description: x || undefined })}
                        />
                        <Choices
                            label="Type"
                            value={v.type}
                            options={[
                                ["string", "Text"],
                                ["integer", "Integer"],
                                ["boolean", "Boolean"],
                            ]}
                            set={(type) =>
                                set({
                                    type: type as Variable["type"],
                                    min: undefined,
                                    max: undefined,
                                    choices: undefined,
                                    default: editable
                                        ? undefined
                                        : type === "integer"
                                          ? 0n
                                          : type === "boolean"
                                            ? false
                                            : "",
                                })
                            }
                        />
                        {v.type === "integer" && (
                            <div className="pe-grid">
                                <Integer
                                    label="Minimum"
                                    value={v.min}
                                    hint="No minimum"
                                    set={(min) => set({ min })}
                                />
                                <Integer
                                    label="Maximum"
                                    value={v.max}
                                    hint="No maximum"
                                    set={(max) => set({ max })}
                                />
                            </div>
                        )}
                        <Toggle
                            label="Editable during setup"
                            value={editable}
                            set={(on) =>
                                set({
                                    editable: on,
                                    default: on
                                        ? v.default
                                        : (v.default ?? initial),
                                })
                            }
                        />
                        {editable && (
                            <Toggle
                                label="Provide a default"
                                value={v.default !== undefined}
                                set={(on) =>
                                    set({ default: on ? initial : undefined })
                                }
                            />
                        )}
                        {(!editable || v.default !== undefined) &&
                            field("Default value", v.default, (value) =>
                                set({ default: value }),
                            )}
                        <div className="pe-bar">
                            <strong>Allowed values</strong>
                            <Button
                                className="secondary"
                                onClick={() =>
                                    set({
                                        choices: [
                                            ...(v.choices ?? []),
                                            initial,
                                        ],
                                    })
                                }
                            >
                                <Plus />
                                Add choice
                            </Button>
                        </div>
                        {v.choices?.map((choice, index) => (
                            <div className="pe-row" key={index}>
                                {field("Choice " + (index + 1), choice, (val) =>
                                    set({
                                        choices: v.choices?.map((x, k) =>
                                            k === index ? (val ?? initial) : x,
                                        ),
                                    }),
                                )}
                                <Remove
                                    label="Remove choice"
                                    run={() =>
                                        set({
                                            choices: v.choices?.filter(
                                                (_, k) => k !== index,
                                            ),
                                        })
                                    }
                                />
                            </div>
                        ))}
                    </section>
                );
            })}
        </>
    );
}
