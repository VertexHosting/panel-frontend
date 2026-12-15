"use client";
import { useParams } from "next/navigation";
import { allowed, useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import { Editor } from "@/components/package-editor/editor";
import type { Opened } from "@/components/package-editor/package";
import { ErrorNotice, Skeleton } from "@/components/common";

export default function PackageEditorPage() {
    const { id } = useParams<{ id?: string }>();
    const { access } = useAuth();
    const permitted = allowed(access, 161) && (!id || allowed(access, 162));
    const valid = !id || /^\d+$/.test(id);
    const stored = useData<Opened>(
        permitted && valid && id ? "/blueprints/" + id + "/editor" : null,
    );
    if (!permitted)
        return (
            <ErrorNotice message="Editing requires blueprint upload access. Opening a library package also requires download access." />
        );
    if (!valid) return <ErrorNotice message="Invalid package ID." />;
    if (stored.error)
        return <ErrorNotice message={stored.error} retry={stored.refresh} />;
    if (id && !stored.data) return <Skeleton />;
    return <Editor key={id ?? "new"} id={id} source={stored.data} />;
}
