import { useEffect, useRef, useState } from "react";
import { Copy, Download, RotateCcw, Type, Upload } from "lucide-react";
import { toast } from "sonner";
import { bytes } from "@/lib/sizes";
import { download } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Remove } from "@/components/package-editor/fields";
import type { Entry } from "@/components/package-editor/entry";
import { checkFiles } from "./package";

import { changeColor, readDesign } from "./design";
import { labels, defaults, type Color } from "./palette";
import type { Appearance } from "@/features/config/panel-config";

export function Colors({
    css,
    layout,
    change,
}: {
    css: string;
    layout: Appearance;
    change: (css: string) => void;
}) {
    const { colors } = readDesign(css).settings;
    return (
        <div className="pe-section">
            <h2>Colors</h2>
            <small>
                Choose overrides for the base appearance. Each choice adds a
                variable in theme.css. Reset a color to use the underlying
                styles.
            </small>
            <div className="te-colors">
                {(Object.keys(labels) as Color[]).map((key) => {
                    const title = labels[key];
                    return (
                        <div key={key} className="te-color">
                            <Label>
                                <input
                                    type="color"
                                    aria-label={title}
                                    value={colors[key] ?? defaults[layout][key]}
                                    onChange={(event) =>
                                        change(
                                            changeColor(
                                                css,
                                                key,
                                                event.target.value,
                                            ),
                                        )
                                    }
                                />
                                <span>
                                    {title}
                                    <small>{colors[key] ?? "Inherited"}</small>
                                </span>
                            </Label>
                            {colors[key] && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    title={"Reset " + title}
                                    aria-label={"Reset " + title}
                                    onClick={() =>
                                        change(changeColor(css, key))
                                    }
                                >
                                    <RotateCcw />
                                </Button>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function Thumbnail({ entry }: { entry: Entry }) {
    const [url, setUrl] = useState("");
    const font = /\.woff2$/i.test(entry.path);
    useEffect(() => {
        if (font) return;
        const src = URL.createObjectURL(entry.data);
        setUrl(src);
        return () => URL.revokeObjectURL(src);
    }, [entry.data, font]);
    return (
        <div className="te-thumbnail">
            {font ? <Type size={18} /> : url && <img src={url} alt="" />}
        </div>
    );
}

export function Assets({
    files,
    change,
}: {
    files: Entry[];
    change: (files: Entry[]) => void;
}) {
    const assets = useRef<HTMLInputElement>(null);
    const thumbnail = useRef<HTMLInputElement>(null);
    function add(list: FileList | null, preview: boolean) {
        if (!list?.length) return;
        const next = preview
            ? files.filter((f) => f.path !== "preview.png")
            : [...files];
        for (const data of list) {
            const name = data.name
                .replace(/[^a-zA-Z0-9._-]+/g, "-")
                .replace(/^\.+/, "");
            next.push({
                path: preview ? "preview.png" : "assets/" + name,
                data,
            });
        }
        try {
            checkFiles(next);
            change(next);
        } catch (e) {
            toast.error((e as Error).message);
        }
    }
    return (
        <div className="pe-section">
            <div className="pe-bar">
                <h2>Assets</h2>
                <div className="pe-actions">
                    <input
                        ref={thumbnail}
                        type="file"
                        hidden
                        accept=".png"
                        onChange={(e) => {
                            add(e.target.files, true);
                            e.target.value = "";
                        }}
                    />
                    <input
                        ref={assets}
                        type="file"
                        hidden
                        multiple
                        accept=".png,.jpg,.jpeg,.webp,.woff2"
                        onChange={(e) => {
                            add(e.target.files, false);
                            e.target.value = "";
                        }}
                    />
                    <Button
                        className="secondary"
                        onClick={() => thumbnail.current?.click()}
                    >
                        {files.some((f) => f.path === "preview.png")
                            ? "Replace thumbnail"
                            : "Add thumbnail"}
                    </Button>
                    <Button
                        className="secondary"
                        onClick={() => assets.current?.click()}
                    >
                        <Upload /> Add assets
                    </Button>
                </div>
            </div>
            <small>
                PNG, JPEG, WebP or WOFF2 up to 5 MB each. The optional library
                thumbnail is a PNG up to 2 MB. Copy an asset’s URL to use it in
                theme.css.
            </small>
            {files.map((entry) => (
                <div className="te-asset" key={entry.path}>
                    <Thumbnail entry={entry} />
                    <span>
                        {entry.path}
                        <small>{bytes(entry.data.size)}</small>
                    </span>
                    {entry.path !== "preview.png" && (
                        <Button
                            variant="ghost"
                            size="icon"
                            title="Copy CSS URL"
                            aria-label={"Copy CSS URL for " + entry.path}
                            onClick={async () => {
                                try {
                                    await navigator.clipboard.writeText(
                                        'url("' + entry.path + '")',
                                    );
                                    toast.success("CSS URL copied");
                                } catch {
                                    toast.error(
                                        "Couldn't access the clipboard.",
                                    );
                                }
                            }}
                        >
                            <Copy />
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        size="icon"
                        title="Download"
                        aria-label={"Download " + entry.path}
                        onClick={() =>
                            download(entry.data, entry.path.split("/").pop()!)
                        }
                    >
                        <Download />
                    </Button>
                    <Remove
                        label={"Remove " + entry.path}
                        run={() =>
                            change(
                                files.filter(
                                    (file) => file.path !== entry.path,
                                ),
                            )
                        }
                    />
                </div>
            ))}
        </div>
    );
}
