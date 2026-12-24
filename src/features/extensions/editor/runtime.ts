import { readFile } from "node:fs/promises";
import type { LayoutRuntime } from "./visual";

// Bundle the same renderer as the live canvas and the standalone vPanel bridge.
export async function readRuntime(): Promise<LayoutRuntime> {
    const [bridge, blocks, style, app, live, interactive, requests, css] =
        await Promise.all([
            readFile(
                process.cwd() + "/examples/extensions/billing/dist/vpanel.js",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/blocks.js",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/style.css",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/app.js",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/live.js",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/interactive.js",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/requests.js",
                "utf8",
            ),
            readFile(
                process.cwd() +
                    "/src/features/extensions/editor/runtime/interactive.css",
                "utf8",
            ),
        ]);
    return {
        bridge,
        blocks,
        style,
        app,
        interactive: {
            "live.js": live,
            "interactive.js": interactive,
            "requests.js": requests,
            "interactive.css": css,
        },
    };
}
