// Development only. Each dist directory gets its own loopback
// origin, separate from the panel and from other extensions.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readPackage, types } from "./extension-package.mjs";
import { extname } from "node:path";
import { once } from "node:events";
import { createRequire } from "node:module";

const panelPort = Number(process.env.PORT || 3000);
if (!Number.isInteger(panelPort) || panelPort < 1 || panelPort > 65535) {
    throw new Error("Invalid panel port");
}
const panel = `http://localhost:${panelPort}`;

async function serve({ manifest, files }) {
    const server = createServer((request, response) => {
        const path = request.url.split("?")[0].slice(1);
        const asset = files["dist/" + path];
        if (
            request.method !== "GET" ||
            request.headers.host !== host ||
            !asset
        ) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, {
            "Content-Type": types.get(extname(path)),
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            // Modules loaded from a sandbox without allow-same-origin use CORS.
            "Access-Control-Allow-Origin": "null",
            "Content-Security-Policy": [
                "default-src 'none'",
                `frame-ancestors ${panel}`,
                "sandbox allow-scripts",
                "form-action 'none'",
                "base-uri 'none'",
                `script-src ${origin}`,
                `style-src ${origin}`,
                `img-src ${origin} data:`,
                `font-src ${origin}`,
            ].join("; "),
        });
        response.end(asset);
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const host = "127.0.0.1:" + server.address().port;
    const origin = "http://" + host;
    server.unref();
    console.log(`${manifest.name} ${manifest.version} at ${origin}`);
    return { ...manifest, origin };
}

const paths = process.argv.slice(2);
if (!paths.length) paths.push("examples/extensions/billing");
const packages = paths.map(readPackage);
const ids = new Set(packages.map((pkg) => pkg.manifest.id));
if (ids.size !== packages.length) throw new Error("Duplicate extension ID");
const extensions = await Promise.all(packages.map(serve));
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(
    process.execPath,
    [next, "dev", "--hostname", "localhost", "--port", String(panelPort)],
    {
        stdio: "inherit",
        env: {
            ...process.env,
            NEXT_PUBLIC_VPANEL_LOCAL_EXTENSIONS: JSON.stringify(extensions),
        },
    },
);
for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => child.kill(signal));
child.once("exit", (code) => {
    process.exitCode = code ?? 1;
});
