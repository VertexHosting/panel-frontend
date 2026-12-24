import { ThemeEditor } from "@/features/themes/editor/theme-editor";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <ThemeEditor key={id} id={id} />;
}
