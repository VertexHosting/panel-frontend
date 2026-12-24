import { serialize, type Draft } from "./package";

const html =
    [
        "<!doctype html>",
        '<html lang="en">',
        "<head>",
        '    <meta charset="utf-8">',
        '    <meta name="viewport" content="width=device-width, initial-scale=1">',
        "    <title>My extension</title>",
        '    <link rel="stylesheet" href="./style.css">',
        '    <script type="module" src="./app.js"></script>',
        "</head>",
        "<body>",
        "    <main>",
        "        <small>My extension</small>",
        "        <h1></h1>",
        "        <p></p>",
        '        <button type="button"></button>',
        "    </main>",
        "</body>",
        "</html>",
    ].join("\n") + "\n";

const script =
    [
        'import { mount } from "./vpanel.js";',
        "",
        "mount((context, { navigate }) => {",
        '    const details = context.page === "details";',
        '    const name = context.instance?.name ?? "your workspace";',
        '    document.querySelector("h1").textContent = details ? "Page details" : "Hello from " + name;',
        '    document.querySelector("p").textContent = details',
        '        ? "Current appearance: " + context.appearance',
        '        : "Edit app.js to change this page.";',
        '    const button = document.querySelector("button");',
        '    button.textContent = details ? "Back to home" : "View details";',
        '    button.onclick = () => navigate(details ? "home" : "details");',
        "});",
    ].join("\n") + "\n";

const style =
    [
        "* { box-sizing: border-box; }",
        "body { margin: 0; background: #1d1e26; color: #f5f5fa; font: 15px system-ui, sans-serif; }",
        "main {",
        "    padding: clamp(24px, 5vw, 56px);",
        "    background: radial-gradient(ellipse at top right, #333861, transparent 75%), #1d1e26;",
        "    border: 1px solid #ffffff18;",
        "    border-radius: 18px;",
        "}",
        "small { font-weight: 600; color: #afbaff; }",
        "h1 { letter-spacing: -.035em; margin: 12px 0 0; overflow-wrap: anywhere; }",
        "p { color: #bebecd; margin: 8px 0 24px; }",
        "button { font: inherit; font-weight: 550; padding: 10px 18px; border-radius: 12px;",
        "    border: 0; background: #c5cdff; color: #171935; cursor: pointer; }",
        "button:hover { background: white; }",
    ].join("\n") + "\n";

export function starter(bridge: string): Draft {
    return {
        manifest: serialize({
            format_version: 1,
            id: "my.extension",
            name: "My extension",
            version: "1.0.0",
            pages: [
                { id: "home", title: "Home", entry: "index.html" },
                { id: "details", title: "Details", entry: "index.html" },
            ],
            slots: [
                {
                    slot: "workspace.navigation",
                    page: "home",
                    label: "My extension",
                },
            ],
        }),
        files: [
            { path: "index.html", data: html },
            { path: "app.js", data: script },
            { path: "style.css", data: style },
            { path: "vpanel.js", data: bridge },
        ],
    };
}
