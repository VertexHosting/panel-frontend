# vPanel

Next.js, TypeScript and shadcn/ui. Run `npm install`, then `npm run dev` on port 3000. Use `npm run build` and `npm start` for production.

Copy `.env.example` to `.env.local` to set NEXT_PUBLIC_API_URL. Configure the API's FRONTEND_URL with the exact frontend origin. Sessions use HttpOnly cookies; production frontend and API must use HTTPS on the same site.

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
