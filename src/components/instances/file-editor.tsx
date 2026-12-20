"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { minimalSetup } from "codemirror";
import { bracketMatching, LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { EditorState, StateEffect } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import {
    EditorView,
    highlightActiveLine,
    highlightActiveLineGutter,
    keymap,
    lineNumbers,
} from "@codemirror/view";

function detectLanguage(filename: string, value: string) {
    const match =
        LanguageDescription.matchFilename(languages, filename) ??
        LanguageDescription.matchFilename(languages, filename.toLowerCase());
    if (match) return match;

    if (/^\.env(?:\.|$)|\.(?:cfg|conf)$/i.test(filename))
        return LanguageDescription.matchLanguageName(languages, "properties");

    const shebang = value.match(
        /^#![^\n]*\b(bash|sh|zsh|python|node|ruby|perl)[\d.]*\b/,
    );
    return (
        shebang && LanguageDescription.matchLanguageName(languages, shebang[1])
    );
}

export default function FileEditor({
    path,
    value,
    readOnly,
    onEdit,
    onSave,
}: {
    path: string;
    value: string;
    readOnly: boolean;
    onEdit?: (content: string) => void;
    onSave?: () => void;
}) {
    const host = useRef<HTMLDivElement>(null);
    const [language, setLanguage] = useState("Plain text");

    // Draft editors keep their own document while typing. Reset only for a
    // new path or an external value supplied by the instance file manager.
    const externalValue = onEdit ? undefined : value;
    const initialContent = useEffectEvent(() => value);
    const changed = useEffectEvent((state: EditorState) =>
        onEdit?.(state.sliceDoc()),
    );
    const save = useEffectEvent(() => onSave?.());
    useEffect(() => {
        const value = externalValue ?? initialContent();
        const parent = host.current!;
        const form = parent.closest("form");
        const view = new EditorView({
            parent,
            doc: value,
            extensions: [
                minimalSetup,
                EditorView.updateListener.of((update) => {
                    if (update.docChanged) changed(update.state);
                }),
                oneDark,
                lineNumbers(),
                bracketMatching(),
                highlightActiveLine(),
                highlightActiveLineGutter(),
                EditorView.lineWrapping,
                EditorState.tabSize.of(4),
                EditorState.readOnly.of(readOnly),
                EditorView.editable.of(!readOnly),
                EditorView.contentAttributes.of({
                    "aria-label": path,
                    "aria-readonly": String(readOnly),
                    tabindex: "0",
                    spellcheck: "false",
                }),
                value.includes("\r\n") && !/(^|[^\r])\n/.test(value)
                    ? EditorState.lineSeparator.of("\r\n")
                    : [],
                keymap.of([
                    {
                        key: "Mod-s",
                        run() {
                            if (!readOnly) {
                                if (form) form.requestSubmit();
                                else save();
                            }
                            return true;
                        },
                    },
                ]),
            ],
        });

        // Read the document once at submit time, including lines outside the viewport.
        function collect(event: FormDataEvent) {
            event.formData.set("content", view.state.sliceDoc());
        }
        form?.addEventListener("formdata", collect);

        const filename = path.slice(path.lastIndexOf("/") + 1);
        const syntax = detectLanguage(filename, value);
        if (syntax) {
            syntax
                .load()
                .then((support) => {
                    if (!view.dom.isConnected) return;
                    view.dispatch({
                        effects: StateEffect.appendConfig.of(support),
                    });
                    setLanguage(syntax.name);
                })
                .catch(() => setLanguage("Plain text"));
        }

        return () => {
            form?.removeEventListener("formdata", collect);
            view.destroy();
        };
    }, [path, externalValue, readOnly]);

    return (
        <>
            <div className="file-editor-info">
                <code title={path}>{path}</code>
                <span>{language} · UTF-8</span>
            </div>
            <div className="file-editor-content" ref={host} />
        </>
    );
}
