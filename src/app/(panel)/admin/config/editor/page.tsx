"use client";
import { useParams } from "next/navigation";
import { allowed, useAuth } from "@/lib/auth";
import { useData } from "@/lib/data";
import { ThemeEditor } from "@/components/theme-editor/editor";
import type { Opened } from "@/components/theme-editor/package";
import { ErrorNotice, Skeleton } from "@/components/common";

export default function ThemeEditorPage() {
    const { id } = useParams<{ id?: string }>();
    const { access } = useAuth();
    const permitted =
        allowed(access, 168) &&
        allowed(access, 169) &&
        (!id || allowed(access, 170));
    const valid = !id || /^\d+$/.test(id);
    const stored = useData<Opened>(
        permitted && valid && id ? "/themes/" + id + "/editor" : null,
    );
    if (!permitted)
        return (
            <ErrorNotice message="Editing requires theme import access. Opening a stored theme also requires export access." />
        );
    if (!valid) return <ErrorNotice message="Invalid theme ID." />;
    if (stored.error)
        return <ErrorNotice message={stored.error} retry={stored.refresh} />;
    if (id && !stored.data) return <Skeleton />;
    return <ThemeEditor key={id ?? "new"} id={id} source={stored.data} />;
}
