import Link from "next/link";
import { Download, Pencil, Trash2 } from "lucide-react";
import { apiBase } from "@/lib/api";
import { Button } from "@/components/ui/button";
import type { SavedBlueprint } from "./blueprint-library";

export function BlueprintActions({
    item,
    canUpload,
    canDownload,
    onDelete,
}: {
    item: SavedBlueprint;
    canUpload: boolean;
    canDownload: boolean;
    onDelete?: () => void;
}) {
    const downloadUrl = apiBase + "/blueprints/" + item.id + "/download";
    return (
        <>
            {canUpload && canDownload && (
                <Button variant="ghost" size="icon" asChild>
                    <Link
                        href={"/admin/blueprints/editor/" + item.id}
                        aria-label={"Edit " + item.filename}
                        title="Edit package"
                        prefetch={false}
                    >
                        <Pencil />
                    </Link>
                </Button>
            )}
            {canDownload && (
                <Button variant="ghost" size="icon" asChild>
                    <a
                        href={downloadUrl}
                        download={item.filename}
                        title="Download package"
                        aria-label={"Download " + item.filename}
                    >
                        <Download />
                    </a>
                </Button>
            )}
            {onDelete && (
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={"Delete " + item.filename}
                    title="Delete package"
                    onClick={onDelete}
                >
                    <Trash2 />
                </Button>
            )}
        </>
    );
}
