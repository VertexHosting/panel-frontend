# Frontend extensions

An extension is a static website plus a manifest that tells vPanel where it belongs. The demo uses fictional billing data. It never contacts a payment provider.

## Create a package in the browser

1. Choose **Administration → Extensions → Open extension editor**. Start with the working example, use **Open file** for a local `.vpx`, or choose **… → Edit package** on an installation.
2. Set the name, ID and version under **Package**. Under **Pages**, map each page ID to an HTML entry. The starter switches between two pages using `context.page` in `app.js`.
3. Add **Placements** to open pages from the workspace sidebar or the instance actions menu. An overview card uses an HTML entry directly. You can edit the same fields as JSON under **manifest.json**.
4. Use **Files** to edit code, add files in subfolders and upload assets. Keep scripts and styles in separate files. Keep the bridge or implement its handshake so vPanel can tell when the page is ready. Renaming an HTML file updates manifest entries. Update references inside your code yourself.
5. Choose **Validate** to check the package, then **Preview** to navigate pages and try placements with a sample instance. Preview requires extension hosting. Each new preview replaces the previous one for your session and expires after 10 minutes. Backend authorization is unavailable in preview.
6. **Download** exports a validated package. **Install** adds a disabled extension. **Save as copy** uses a new ID and leaves out access settings and backend secrets. To update in place, open the arrow beside **Save as copy** and confirm **Replace original**. Re-enable the extension after review.

The [editor](../src/components/extension-editor/editor.tsx) keeps a local draft. [Package helpers](../src/components/extension-editor/package.ts) read the manifest and send the files to the API for packaging. [Preview](../src/components/extension-editor/preview.tsx) uses the same isolated frame as installed extensions and keeps navigation inside the draft.

## Try it

Run these commands from the frontend root with the usual local API running. Use a local test account and packages you trust. Install dependencies with `npm install` if needed.

```sh
npm run dev:extensions
```

Open [localhost:3000](http://localhost:3000) and sign in. Use `localhost` for the panel because the extension host uses `127.0.0.1`. Set `PORT` if your panel uses a different port. The API's configured frontend URL must match.

- Open **Billing** from the workspace sidebar or quick search to see the standalone page.
- In the customer view, open an active instance. Click **Manage billing** or **View plan** in the card under Resources. The page keeps the instance selected.
- Click **View invoices** and expand a month. The frame grows to fit the invoice breakdown. Click the instance name to go back.

To try your own extension, copy [the sample](../examples/extensions/billing), change its ID and edit the copy. Stop the preview before restarting it. The launcher reads the files once at startup.

```sh
npm run dev:extensions -- ./my-extension
npm run pack:extension -- ./my-extension
```

Omit the path to pack the example. The packer writes a ZIP with the `.vpx` suffix under `target/extensions/`. Preview one or more folders or archives together using unique extension IDs.

```sh
npm run pack:extension
npm run dev:extensions -- target/extensions/vertex.billing-0.1.0.vpx
```

## Install a package in vPanel

Ordinary `npm run dev` and production builds load the signed-in user's installed extensions from `GET /v1/me/extensions`. The preview launcher overrides that list with the packages passed to it.

1. Start the updated API, then run `npm run pack:extension` and `npm run dev`. Open **Administration → Extensions → Set up hosting**. With the panel and API on `localhost`, save `http://127.0.0.1:22018`. Use a dedicated HTTPS hostname in production. See the API repository's `docs/extensions.md` for reverse proxy setup.
2. Choose **Install extension** and select `target/extensions/vertex.billing-0.1.0.vpx`.
3. Review **Package contents**. New installs start disabled. Turn on Billing, choose **Add myself**, then **Save and enable**. Switch to **Workspace** to open Billing.
4. Use **Edit access** to add individual accounts or include all signed-in users. Choosing everyone replaces the individual list and includes future users. Removing the last user disables Billing.

Admins with `extensions.host` can change the shared origin under **Edit origin**. Clear the field and select **Pause hosting** to hide all extensions without uninstalling them. The API reads the setting from PostgreSQL on each request. No frontend rebuild or API restart is needed when changing the URL.

For a package with a service, use **Connect backend**, then **Issue secret**. Copy the secret to the service immediately. Changing or clearing the URL disables the extension and revokes the old secret. Keep secrets out of the package.

Use the **…** menu to download a copy, replace a package with the same manifest ID or uninstall it. Replacement keeps settings and disables the new version for review. If another admin changed the installation, refresh and review their changes before retrying.

The [admin page](../src/app/%28panel%29/admin/extensions/page.tsx) loads installations and hosting status. [ExtensionRow](../src/components/extensions/row.tsx) shows the manifest and available actions. [ExtensionDialog](../src/components/extensions/dialogs.tsx) opens the matching form. [The API helpers](../src/lib/extension-admin.ts) send the package or settings along with the revision for existing installations. After a save, the page refreshes both the admin list and your workspace links.

## Follow the code

### 1. Place the UI

Start in [manifest.json](../examples/extensions/billing/manifest.json). Each page has a stable ID, a title and an HTML entry relative to `dist/`. Pages can share an entry and select content using `context.page`. Use lowercase letters, digits, hyphens and dots for IDs, starting with a letter or digit.

| Slot                   | Fields           | Result                                            |
| ---------------------- | ---------------- | ------------------------------------------------- |
| `workspace.navigation` | `label`, `page`  | Link in the workspace navigation and quick search |
| `instance.actions`     | `label`, `page`  | Link in a customer instance header                |
| `instance.overview`    | `title`, `entry` | Embedded card in a customer instance overview     |

In [extension-package.mjs](../scripts/extension-package.mjs), `readPackage()` reads a folder or archive. `readDirectory()` picks up the manifest and assets. `readArchive()` reads ZIP entries in memory. Both use `validateFiles()` for path and size checks. Keep the manifest under 32 KiB and the package within 512 files and 10 MB, both compressed and expanded. Use ordinary static filenames and relative imports. The `types` map lists accepted file types. The packer skips hidden files and source maps.

[pack-extension.mjs](../scripts/pack-extension.mjs) uses the same reader before compressing. In [dev-extensions.mjs](../scripts/dev-extensions.mjs), `serve()` starts a separate loopback server for each package and passes the manifest and its assigned origin to Next.js. Keep secrets out of both the manifest and the assets.

### 2. Follow a click

[extensions.ts](../src/lib/extensions.ts) is where the panel reads the registry. `extensionLinks()` picks the links for one slot. `extensionHref()` constructs a local path such as `/extensions/vertex.billing/overview?instance=123`.

[AppShell](../src/components/app-shell.tsx) adds workspace links to the existing navigation and search. [SectionNavigation](../src/components/shell.tsx) keeps the extension selected on subpages. [InstancePage](../src/components/instances/detail.tsx) uses [ExtensionSlot](../src/components/extensions/slot.tsx) twice, once for native links and once for embedded cards.

The [dynamic route](../src/app/%28panel%29/extensions/%5Bextension%5D/%5Bpage%5D/page.tsx) checks the instance parameter. `ExtensionRoute` looks up both IDs in the current account's registry. `useRegistry()` refreshes that registry every minute while the tab is visible. A new revision reloads open frames. [ExtensionScreen](../src/components/extensions/page.tsx) rechecks instance access through `/me/instances/{id}` for direct links and while the page is open. A denied lookup prevents that frame from mounting. Never treat an ID from the browser as proof of access.

### 3. Talk to the panel

[ExtensionFrame](../src/components/extensions/frame.tsx) creates a sandboxed iframe. Its `connect()` checks the sending window, opaque origin, protocol version and one-time nonce before accepting a private message port. `dispose()` closes the port and removes the listeners. `fail()` shows a retry action if startup fails or takes longer than 15 seconds for a static extension or 45 seconds for one with a backend. [extensions.css](../src/components/extensions/extensions.css) handles loading, frame sizing and small screens.

In your own extension, copy [vpanel.js](../examples/extensions/billing/dist/vpanel.js) alongside your JavaScript. Load your entry as an external module. Here's the core of [app.js](../examples/extensions/billing/dist/app.js).

```js
import { mount } from "./vpanel.js";

mount(({ page, slot, instance, appearance }, { navigate }) => {
    document.body.dataset.appearance = appearance;
    document.querySelector("h2").textContent = instance?.name ?? "Workspace";
    const button = document.querySelector("button");
    button.textContent = slot ? "View plan" : "View invoices";
    button.onclick = () => navigate(slot ? "overview" : "invoices");
});
```

`mount()` waits for context and reports when rendering finishes. `page` is null inside a card. `slot` is null on a page. `instance` is either null or an object with only `id` and `name`. No user token, API key or session details are sent. `navigate()` takes a page ID from the same package. The panel keeps the instance ID.

The panel reports its available width. The bridge measures the body after layout and reports height changes. Keep the body margin at zero and let content determine its height. Cards can grow to 600 px and pages to 4096 px before scrolling internally.

The [sample HTML](../examples/extensions/billing/dist/index.html) and [CSS](../examples/extensions/billing/dist/style.css) show a framework-free implementation. The preview host allows local static assets and blocks external API calls. Use this preview to develop UI with sample data.

### 4. Open an installed extension

In [frame.tsx](../src/components/extensions/frame.tsx), `start()` posts the revision and optional instance ID to `/me/extensions/{slug}/launch`. The API checks access and returns a temporary base URL on the isolated asset host. The frame resolves its declared HTML entry relative to that URL. Keep all imports relative and never share the frame URL.

If an administrator configured an external backend, `context.apiUrl` contains its origin. Call `authorize()` on the bridge to get a one-time code. The panel fixes the extension, revision and instance from the open frame. The sample below assumes you implemented `/session` on your backend.

```js
mount(async ({ apiUrl }, { authorize }) => {
    if (!apiUrl) return;
    const code = await authorize();
    const response = await fetch(new URL("/session", apiUrl), {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
    });
    if (!response.ok) throw new Error("Couldn't start a session");
});
```

Your backend exchanges that code with vPanel using its own secret. Only the backend receives the verified identity. It must enforce its own permissions. Never embed the backend secret or any vPanel key in the package. The local preview intentionally has no code exchange.
