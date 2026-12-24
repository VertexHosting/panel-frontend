import { useEffect, useRef, useState } from "react";
import { ImagePlus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { NativeSelect } from "@/components/ui/native-select";
import type { Draft } from "./package";
import { checkFiles } from "./package";
import { changeDesign, type Settings } from "./design";

const options = {
    font: {
        name: "Typeface",
        accept: ".woff2",
        choices: {
            rounded: "Rounded",
            modern: "System",
            serif: "Serif",
            mono: "Monospace",
        },
    },
    logo: { name: "Panel logo", accept: ".png,.webp,.jpg,.jpeg", choices: {} },
    wallpaper: {
        name: "Background",
        accept: ".png,.webp,.jpg,.jpeg",
        choices: { flat: "Solid", glow: "Accent glow" },
    },
    thumbnail: { name: "Library thumbnail", accept: ".png", choices: {} },
};
type Target = keyof typeof options;
type Props = {
    target: Target;
    draft: Draft;
    settings: Settings;
    edit: (patch: Partial<Draft>) => void;
};

export function AssetControl({ target, draft, settings, edit }: Props) {
    const config = options[target];
    const input = useRef<HTMLInputElement>(null);
    const thumbnail = target === "thumbnail";
    const value = thumbnail ? "preview.png" : settings[target];
    const selected = draft.files.find((f) => f.path === value);
    const choices = draft.files.filter(
        (f) =>
            f.path !== "preview.png" &&
            config.accept
                .split(",")
                .some((end) => f.path.toLowerCase().endsWith(end)),
    );
    const [image, setImage] = useState("");
    useEffect(() => {
        if (target === "font" || !selected) {
            setImage("");
            return;
        }
        const url = URL.createObjectURL(selected.data);
        setImage(url);
        return () => URL.revokeObjectURL(url);
    }, [selected, target]);

    function upload(data: File) {
        try {
            const ext = data.name.toLowerCase().split(".").at(-1);
            if (!config.accept.split(",").includes("." + ext))
                throw new Error(
                    "Choose a " +
                        config.accept.replaceAll(",", ", ") +
                        " file.",
                );
            const files = thumbnail
                ? draft.files.filter((f) => f.path !== "preview.png")
                : [...draft.files];
            const base =
                data.name
                    .replace(/\.[^.]+$/, "")
                    .replace(/[^a-zA-Z0-9_-]+/g, "-")
                    .slice(0, 100) || target;
            let path = thumbnail ? "preview.png" : "assets/" + base + "." + ext;
            let suffix = 2;
            while (files.some((f) => f.path === path))
                path = "assets/" + base + "-" + suffix++ + "." + ext;
            files.push({ path, data });
            checkFiles(files);
            edit(
                thumbnail
                    ? { files }
                    : {
                          files,
                          css: changeDesign(draft.css, { [target]: path }),
                      },
            );
        } catch (error) {
            toast.error((error as Error).message);
        }
    }
    function select(path: string) {
        if (thumbnail)
            return edit({
                files: draft.files.filter((f) => f.path !== "preview.png"),
            });
        edit({ css: changeDesign(draft.css, { [target]: path || undefined }) });
    }
    const missing = value && !selected && !Object.hasOwn(config.choices, value);
    return (
        <div data-control={target} className="tb-control">
            <div className="tb-row">
                <h3>{config.name}</h3>
                {value && (!thumbnail || selected) && (
                    <button
                        type="button"
                        className="tb-link"
                        onClick={() => select("")}
                    >
                        <X size={12} />
                        {thumbnail ? "Remove" : "Reset"}
                    </button>
                )}
            </div>
            {!thumbnail && (
                <NativeSelect
                    aria-label={config.name}
                    value={value ?? ""}
                    onChange={(event) => select(event.target.value)}
                >
                    <option value="">
                        {target === "logo" ? "vPanel logo" : "Layout default"}
                    </option>
                    {Object.entries(config.choices).map(([id, label]) => (
                        <option key={id} value={id}>
                            {label}
                        </option>
                    ))}
                    {missing && <option value={value}>Missing file</option>}
                    {choices.map(({ path }) => (
                        <option value={path} key={path}>
                            {path.slice(7)}
                        </option>
                    ))}
                </NativeSelect>
            )}
            <input
                hidden
                ref={input}
                type="file"
                aria-label={"Upload " + config.name}
                accept={config.accept}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) upload(file);
                }}
            />
            <button
                type="button"
                className="tb-upload"
                onClick={() => input.current?.click()}
            >
                {image ? (
                    <img alt="" src={image} />
                ) : target === "font" ? (
                    <Upload size={18} />
                ) : (
                    <ImagePlus size={19} />
                )}
                <span>
                    {target === "font"
                        ? "Upload font"
                        : selected
                          ? "Replace image"
                          : "Upload image"}
                    <small>
                        {thumbnail
                            ? "PNG up to 2 MB"
                            : target === "font"
                              ? "WOFF2 up to 5 MB"
                              : "PNG, WebP or JPEG up to 5 MB"}
                    </small>
                </span>
            </button>
        </div>
    );
}
