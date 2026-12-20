import { ExtensionEditor } from "@/components/extension-editor/editor";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <ExtensionEditor key={id} id={id} />;
}
