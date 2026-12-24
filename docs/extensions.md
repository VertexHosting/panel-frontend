# Frontend extensions

An extension is a static website plus a manifest that tells vPanel where it belongs. The demo uses fictional billing data. It never contacts a payment provider.

## Create a package in the browser

Open **Administration → Extensions → Build extension**. Pick a welcome guide, service status page, feedback form, instance card, help center, command library, maintenance notice or blank page. You can also use **Open file** for a local `.vpx` or **… → Edit package** on an installation.

1. Name the extension. Select a block in the preview to edit it, or use **Add block**. Drag the handles to reorder blocks, or use the up and down arrows. Uploaded images travel with the package.
2. Use **Placement** to name the page and put it in the workspace sidebar, instance actions, or an instance overview card. Use **+** beside the page selector for another page. To keep a page out of navigation, turn off all placements and link to it with a page button.
3. In **Style**, pick a light or dark background and an accent color. **Try it** lets you navigate pages, expand questions and try the checklist. Checks reset when the page reopens. Switch the preview between Workspace and Web server to see how `{{instance.name}}` and `{{instance.id}}` change when an instance is available.
4. Choose **Review** to check the pages, placements, generated ID and version. **Validate** checks the package with the API. **Download** exports a `.vpx`. **Install** adds a disabled extension. Grant access and enable it when ready.

**Try it** renders the standard blocks locally. **Preview** runs the actual package in an isolated frame, including custom code. It requires extension hosting, uses sample data and has no backend authorization. A preview replaces the previous one for your session and expires after 10 minutes.

When editing an installation, **Save as copy** uses a new ID and leaves out access settings and backend secrets. To update in place, open the arrow beside **Save as copy** and confirm **Replace original**. Re-enable the extension after review.

### Connect a page to your API

Start with **Service status**. Select **Try it → Check status** to see a sample response, then switch to **Error** and try again. Expand **Request preview** to inspect the last simulated request. Both previews use local examples and skip sign-in.

1. Choose **Add block → HTTP request**. Use **Button** to run on demand, **Page load** to read data when the page opens or **Typing** to search after a 350 ms pause. The automatic triggers use GET. Choose a button for POST, PUT, PATCH or DELETE. DELETE requires a confirmation.
2. Enter a path on the connected backend, such as `/status`. On an instance page, use `/instances/{{instance.id}}/usage`. A typing request can use `/search?q={{value}}`. The extension encodes each variable in the path. **Page load** can only reference instance context in the request itself.
3. To send a message, start with **Feedback form** or add a **Text input** first. A button can send it by choosing its label under **Request body**. Adjust the JSON key or use **Edit JSON** for a nested body such as `{"ticket":{"description":"{{inputs.message}}"}}`. Values inserted into JSON strings remain strings.
4. Name the result under **Save response as**. In **Sample response**, paste fictional JSON matching your API. Click the generated fields to insert them into messages on this page. For example, a response named `status` containing `{"data":{"region":"Frankfurt"}}` makes `{{status.data.region}}` available. Clear **Show after success** if another block displays the result.
5. On a notice or another block, open **Visibility** and choose the request. Show a block while waiting, after success or failure, or by comparing a field such as `data.region` with `Frankfurt`. Edit mode keeps every block visible. Use **Try it** to see the rules in action.

After installing the package, choose **… → Connect backend**. The administrator sets the HTTPS origin. A disconnected installation cannot make requests. The browser sends requests directly from the sandbox with credentials omitted and redirects blocked. Return JSON under 1 MB or HTTP 204 for an empty result. The request times out after 30 seconds.

For an authenticated action, turn on **Headers and sign-in → Send a vPanel sign-in code**. Your backend receives a fresh `X-vPanel-Code` header for each request. Exchange it as described below, then check the user's access to the requested resource. Allow the sandbox's opaque origin and the required methods and headers in CORS preflight responses. An origin check alone cannot authenticate a user.

**Keep secrets on the backend.** Anyone with the package can read its paths, headers, request bodies and examples. Use custom headers only for public metadata.

### Advanced mode

Switch on **Advanced mode** for the manifest, page mappings, HTML, CSS, JavaScript and other assets. A fresh draft starts with a working code example. After choosing a visual template, both modes edit the same draft. Keep scripts and styles in separate files. Keep the bridge or implement its handshake so vPanel knows when a page is ready.

The [templates](../src/features/extensions/editor/templates.json) are bundled with the frontend. The [builder](../src/features/extensions/editor/visual.ts) saves the layout in `dist/content.js` alongside the generated HTML, renderer and bridge. It reads the layout as data without running uploaded code. Custom scripts, styles and extra files survive visual edits. Packages with hand-written layouts or incompatible page mappings open in Advanced mode. Switching it off still lets you edit package settings and placements without rebuilding the layout.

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

The [admin page](../src/app/%28panel%29/admin/extensions/page.tsx) loads installations and hosting status. [ExtensionRow](../src/features/extensions/extension-row.tsx) shows the manifest and available actions. [ExtensionDialog](../src/features/extensions/extension-dialogs.tsx) opens the matching form. [The API helpers](../src/features/extensions/management.ts) send the package or settings along with the revision for existing installations. After a save, the page refreshes both the admin list and your workspace links.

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

[registry.ts](../src/features/extensions/registry.ts) is where the panel reads the registry. `extensionLinks()` picks the links for one slot. `extensionHref()` constructs a local path such as `/extensions/vertex.billing/overview?instance=123`.

[AppShell](../src/components/navigation/app-shell.tsx) loads the registry. [linksForSection](../src/components/navigation/links.ts) includes workspace links in the sidebar and command palette. [InstanceHeader](../src/features/instances/instance-header.tsx) renders action links and [InstanceOverview](../src/features/instances/instance-overview.tsx) renders embedded cards. Both use [ExtensionSlot](../src/features/extensions/slot.tsx).

The [dynamic route](../src/app/%28panel%29/extensions/%5Bextension%5D/%5Bpage%5D/page.tsx) checks the instance parameter. `ExtensionRoute` looks up both IDs in the current account's registry. `useRegistry()` refreshes that registry every minute while the tab is visible. A new revision reloads open frames. [ExtensionScreen](../src/features/extensions/extension-route.tsx) rechecks instance access through `/me/instances/{id}` for direct links and while the page is open. A denied lookup prevents that frame from mounting. Never treat an ID from the browser as proof of access.

### 3. Talk to the panel

[ExtensionFrame](../src/features/extensions/frame.tsx) creates a sandboxed iframe. Its `connect()` checks the sending window, opaque origin, protocol version and one-time nonce before accepting a private message port. `dispose()` closes the port and removes the listeners. `fail()` shows a retry action if startup fails or takes longer than 15 seconds for a static extension or 45 seconds for one with a backend. [extensions.css](../src/features/extensions/extensions.css) handles loading, frame sizing and small screens.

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

In [frame.tsx](../src/features/extensions/frame.tsx), `start()` posts the revision and optional instance ID to `/me/extensions/{slug}/launch`. The API checks access and returns a temporary base URL on the isolated asset host. The frame resolves its declared HTML entry relative to that URL. Keep all imports relative and never share the frame URL.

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
