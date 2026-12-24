import { useState } from "react";
import { Choices, Toggle } from "@/components/package-editor/fields";
import { ExtensionFrame } from "@/features/extensions/frame";
import { sampleInstance } from "./design";
import type { Manifest } from "./package";

export function Preview({ model, base }: { model: Manifest; base: string }) {
    const targets = [
        ...model.pages.map((p) => ({
            key: "page/" + p.id,
            label: "Page · " + p.title,
            title: p.title,
            entry: p.entry,
            target: { page: p.id },
            instance: false,
        })),
        ...model.slots.map((s, i) => {
            const key = "slot/" + i;
            if (s.slot === "instance.overview")
                return {
                    key,
                    label: "Overview card · " + s.title,
                    title: s.title,
                    entry: s.entry,
                    target: { slot: s.slot },
                    instance: true,
                };
            const page = model.pages.find((p) => p.id === s.page)!;
            const instance = s.slot === "instance.actions";
            return {
                key,
                label:
                    (instance ? "Instance action · " : "Sidebar · ") + s.label,
                title: page.title,
                entry: page.entry,
                target: { page: page.id },
                instance,
            };
        }),
    ];
    const initial =
        targets.find((target) => target.key.startsWith("slot/")) ?? targets[0];
    const [key, setKey] = useState(initial.key);
    const [example, setExample] = useState(initial.instance);
    const selected = targets.find((t) => t.key === key)!;
    const instance = example ? sampleInstance : undefined;
    return (
        <>
            <div className="pe-section">
                <h2>Preview</h2>
                <div className="pe-grid">
                    <Choices
                        label="Page or placement"
                        value={key}
                        options={targets.map((t) => [t.key, t.label])}
                        set={(key) => {
                            setKey(key);
                            setExample(
                                targets.find((t) => t.key === key)!.instance,
                            );
                        }}
                    />
                    {key.startsWith("page/") && (
                        <Toggle
                            label="Use example instance"
                            value={example}
                            set={setExample}
                        />
                    )}
                </div>
                <small>
                    Preview uses sample data and has no backend authorization.
                    If it expires after 10 minutes, exit and start a new
                    preview.
                </small>
            </div>
            <div className="pe-section">
                <h3>{selected.title}</h3>
                <ExtensionFrame
                    key={key + String(example)}
                    extension={{ ...model, origin: base }}
                    entry={selected.entry}
                    title={selected.title}
                    target={selected.target}
                    instance={instance}
                    onNavigate={(page) => setKey("page/" + page)}
                />
            </div>
        </>
    );
}
