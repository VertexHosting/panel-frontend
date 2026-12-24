"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence } from "motion/react";
import {
    Check,
    ChevronDown,
    Download,
    LoaderCircle,
    Save,
    Upload,
} from "lucide-react";
import { bytes } from "@/lib/sizes";
import { Confirm } from "@/components/dialogs";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Action = "validate" | "save" | "download" | "replace";

type ActionProps = {
    extension: ".vbp" | ".vpt" | ".vpx";
    busy: Action | "open" | "preview" | null;
    run: (operation: Action) => Promise<void>;
    original?: string;
    replaceAllowed: boolean;
    replaceDescription: string;
    children?: ReactNode;
};

type Props = ActionProps & {
    title: string;
    filename: string;
    archive?: File;
    dirty: boolean;
    load: (file: File) => Promise<void>;
    openOnly?: boolean;
};

export function PackageHeader({
    title,
    filename,
    extension,
    archive,
    dirty,
    busy,
    load,
    openOnly = false,
    ...actions
}: Props) {
    const [pending, setPending] = useState<File>();
    const fileInput = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!dirty) return;
        function warn(event: BeforeUnloadEvent) {
            event.preventDefault();
            event.returnValue = true;
        }
        function leave(event: MouseEvent) {
            const link =
                event.target instanceof Element
                    ? event.target.closest("a[href]")
                    : null;
            if (
                !link ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey ||
                link.hasAttribute("download") ||
                link.getAttribute("target") === "_blank"
            )
                return;
            if (
                !window.confirm(
                    "Leave the editor and discard your unsaved changes?",
                )
            ) {
                event.preventDefault();
                event.stopPropagation();
            }
        }
        window.addEventListener("beforeunload", warn);
        document.addEventListener("click", leave, true);
        return () => {
            window.removeEventListener("beforeunload", warn);
            document.removeEventListener("click", leave, true);
        };
    }, [dirty]);

    return (
        <>
            <div className="pe-header">
                <div>
                    <h1>{title}</h1>
                    <div className="pe-state">
                        {archive && <Check size={14} />}
                        <span>
                            {filename || "Untitled"}
                            {dirty ? " · Unsaved" : ""}
                            {archive
                                ? " · Validated · " + bytes(archive.size)
                                : ""}
                        </span>
                    </div>
                </div>
                <div className="pe-actions">
                    <input
                        ref={fileInput}
                        hidden
                        type="file"
                        accept={extension}
                        aria-label="Open local package"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) {
                                if (dirty) setPending(file);
                                else void load(file);
                            }
                        }}
                    />
                    <Button
                        className="secondary"
                        disabled={!!busy}
                        onClick={() => fileInput.current?.click()}
                    >
                        {busy === "open" ? (
                            <LoaderCircle className="spin" />
                        ) : (
                            <Upload />
                        )}
                        Open file
                    </Button>
                    {!openOnly && (
                        <PackageActions
                            {...actions}
                            busy={busy}
                            extension={extension}
                        />
                    )}
                </div>
            </div>
            <AnimatePresence>
                {pending && (
                    <Confirm
                        key="open"
                        title="Discard unsaved changes?"
                        description={
                            "Opening " +
                            pending.name +
                            " will replace your current draft."
                        }
                        action="Open file"
                        onClose={() => setPending(undefined)}
                        onConfirm={async () => {
                            await load(pending);
                            setPending(undefined);
                        }}
                    />
                )}
            </AnimatePresence>
        </>
    );
}

export function PackageActions({
    extension,
    busy,
    run,
    original,
    replaceAllowed,
    replaceDescription,
    children,
}: ActionProps) {
    const [replacing, setReplacing] = useState(false);
    return (
        <>
            <Button
                className="secondary"
                disabled={!!busy}
                onClick={() => void run("validate")}
            >
                {busy === "validate" ? (
                    <LoaderCircle className="spin" />
                ) : (
                    <Check />
                )}
                Validate
            </Button>
            <Button
                className="secondary"
                disabled={!!busy}
                onClick={() => void run("download")}
            >
                {busy === "download" ? (
                    <LoaderCircle className="spin" />
                ) : (
                    <Download />
                )}
                Download
            </Button>
            {children}
            <div className={replaceAllowed ? "pe-split" : ""}>
                <Button disabled={!!busy} onClick={() => void run("save")}>
                    {busy === "save" || busy === "replace" ? (
                        <LoaderCircle className="spin" />
                    ) : (
                        <Save />
                    )}
                    {original
                        ? "Save as copy"
                        : extension === ".vpx"
                          ? "Install"
                          : "Save to library"}
                </Button>
                {replaceAllowed && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                disabled={!!busy}
                                size="icon"
                                aria-label="More save options"
                            >
                                <ChevronDown />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                                onSelect={() => setReplacing(true)}
                            >
                                Replace original…
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
            <AnimatePresence>
                {replacing && original && (
                    <Confirm
                        key="replace"
                        title="Replace the original package?"
                        description={replaceDescription}
                        action="Replace original"
                        confirmation={original}
                        onClose={() => setReplacing(false)}
                        onConfirm={() => run("replace")}
                    />
                )}
            </AnimatePresence>
        </>
    );
}
