import { readFile } from "node:fs/promises";
import { ExtensionEditor } from "@/components/extension-editor/editor";

export default async function Page() {
    // Ship the same bridge as the standalone example, including in offline installs.
    const bridge = await readFile(
        process.cwd() + "/examples/extensions/billing/dist/vpanel.js",
        "utf8",
    );
    return <ExtensionEditor bridge={bridge} />;
}
