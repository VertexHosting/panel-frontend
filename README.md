# vPanel

[Join the Vertex Discord](https://discord.gg/F3jstWeYyK)

> **Source available for inspection only.** Under the [license](LICENSE),
> you need the licensor's prior written permission to build, run, modify or
> redistribute this project. Commercial use requires a separate written agreement.

Next.js, TypeScript and shadcn/ui. Run `npm install`, then `npm run dev` on port 3000. Use `npm run build` and `npm start` for production.

Copy `.env.example` to `.env.local` to set NEXT_PUBLIC_API_URL. Configure the API's FRONTEND_URL with the exact frontend origin. Sessions use HttpOnly cookies; production frontend and API must use HTTPS on the same site.

## Official blueprint repository

Open **Admin → Blueprints → Official repository** to browse the [public Vertex catalog](https://vertexapp.net/vpanel/repository/index.json). Opening this tab contacts vertexapp.net without credentials or a referrer. Panels with a custom Content Security Policy need to allow `https://vertexapp.net` in `connect-src` to use the repository. The local library works independently.

**Import** requires blueprint upload permission and HTTPS or localhost. The browser checks the size and SHA-256 against the catalog before submitting the original package to the usual upload endpoint. Each import adds a separate copy. It never replaces existing blueprints or changes instances.

## Blueprint starters

The guided editor loads [the catalog](public/blueprint-starters/catalog.json) from the frontend. Each `id` names a folder containing `Blueprint.toml`. List the other bundled files in `files`, using paths relative to that folder. Everything in `public/` is publicly readable. Only bundle trusted examples and keep secrets out.

Copy the [executable starter](public/blueprint-starters/executable) to add another file-based template. Set `upload` to an installation asset path. Include a sample in `files` to make the upload optional. Enable `program` for programs already in the image, `arguments` for startup arguments and `suggestPort` for an optional port.

For a reusable blueprint specific to your panel, save a complete `.vbp` in the library. **Start from a saved blueprint** loads it through the API and defaults to saving a copy.

## Frontend extensions

Open **Admin → Extensions → Build extension** to design pages and instance cards. Start with a template or blank page, add blocks, choose where each page appears and use **Review** to export or install it. **Advanced mode** opens the manifest and source files.

Use `npm run dev:extensions` to preview the sample billing extension locally. Sign in at [localhost:3000](http://localhost:3000) and open Billing or a customer instance. Run `npm run pack:extension` to build a `.vpx` file. See the [extension walkthrough](docs/extensions.md) for the manifest, bridge and custom package commands.

## Linux installation

Use the [vPanel installer](https://github.com/VertexHosting/panel-api/blob/main/docs/install.md) from the API repository to install both services. The packaged frontend runs on `127.0.0.1:22017` and uses the panel's own origin for `/v1` requests.

The Linux workflow sets `VPANEL_STANDALONE=1` and an empty `NEXT_PUBLIC_API_URL` at build time. It packages the standalone server, static assets and Node.js for amd64 and arm64. Each successful push to main refreshes one [nightly prerelease](https://github.com/VertexHosting/panel-frontend/releases/tag/nightly) with both archives and their SHA-256 checksums. The guided installer downloads these builds without GitHub authentication.

For a stable release, push a matching `vMAJOR.MINOR.PATCH` tag here before publishing the API release.

## Finding your way around

- [Routes](src/app) follow the URL. Parentheses group routes without adding to the URL.
- [Features](src/features) contain screens, forms, types and request helpers grouped by what they do.
- [Components](src/components) are shared UI, including [navigation](src/components/navigation) and [form controls](src/components/forms).
- [Library](src/lib) contains the [HTTP client](src/lib/api.ts), [permissions](src/lib/permissions.ts) and shared utilities.

## Checks

Run `npm run typecheck`, `npm run format:check` and `npm run build` from this directory. Use four spaces. Prettier and EditorConfig are configured.
