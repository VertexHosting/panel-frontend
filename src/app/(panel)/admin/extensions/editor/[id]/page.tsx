import { readRuntime } from "@/features/extensions/editor/runtime";
import { ExtensionEditor } from "@/features/extensions/editor/extension-editor";

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return <ExtensionEditor key={id} id={id} runtime={await readRuntime()} />;
}
