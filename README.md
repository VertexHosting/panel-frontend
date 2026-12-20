# vPanel

[Join the Vertex Discord](https://discord.gg/F3jstWeYyK)

> **Source available for inspection only.** Under the [license](LICENSE),
> you need the licensor's prior written permission to build, run, modify or
> redistribute this project. Commercial use requires a separate written agreement.

Next.js, TypeScript and shadcn/ui. Run `npm install`, then `npm run dev` on port 3000. Use `npm run build` and `npm start` for production.

Copy `.env.example` to `.env.local` to set NEXT_PUBLIC_API_URL. Configure the API's FRONTEND_URL with the exact frontend origin. Sessions use HttpOnly cookies; production frontend and API must use HTTPS on the same site.

## Frontend extensions

Use `npm run dev:extensions` to preview the sample billing extension locally. Sign in at [localhost:3000](http://localhost:3000) and open Billing or a customer instance. Run `npm run pack:extension` to build a `.vpx` file. See the [extension walkthrough](docs/extensions.md) for the manifest, bridge and custom package commands.

## Linux installation

Use the [vPanel installer](https://github.com/VertexHosting/panel-api/blob/main/docs/install.md) from the API repository to install both services. The packaged frontend runs on `127.0.0.1:22017` and uses the panel's own origin for `/v1` requests.

The Linux workflow sets `VPANEL_STANDALONE=1` and an empty `NEXT_PUBLIC_API_URL` at build time. It packages the standalone server, static assets and Node.js for amd64 and arm64. Each successful push to main refreshes one [nightly prerelease](https://github.com/VertexHosting/panel-frontend/releases/tag/nightly) with both archives and their SHA-256 checksums. The guided installer downloads these builds without GitHub authentication.

For a stable release, push a matching `vMAJOR.MINOR.PATCH` tag here before publishing the API release.

## Structure

- `src/app/(panel)/page.tsx`: customer workspace
- `src/app/(panel)/admin`: administration routes
- `src/app/(panel)/profile`, `security`, `sessions`, `preferences`: account routes
- `src/app/(auth)`: authentication routes
- `src/app/providers.tsx`: session, motion, tooltips and notifications
- `src/components/app-shell.tsx`: shared navigation and access gate
- `src/components`: feature screens and forms
- `src/components/ui`: shadcn primitives
- `src/lib`: API requests, session types and permissions

Routes render their own screens. There is no catch-all page switch. API endpoints and payload names are unchanged.

## Checks

`npm run build`, `npm run typecheck`, `npm run format:check`.

Use four spaces. Prettier and EditorConfig are configured. Browser checks use disposable fixture data, not live backend mutations. No new tests were added.
