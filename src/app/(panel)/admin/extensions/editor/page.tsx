import { ExtensionEditor } from "@/features/extensions/editor/extension-editor";
import { readRuntime } from "@/features/extensions/editor/runtime";

export default async function Page() {
    return <ExtensionEditor runtime={await readRuntime()} />;
}
