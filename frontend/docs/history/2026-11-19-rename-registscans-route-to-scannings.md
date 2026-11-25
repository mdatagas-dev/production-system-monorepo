# Rename Registscan Route to Scannings

Date: 2026-11-19

## Summary
- Renamed the frontend route `/manage/registscans` to `/manage/scannings` so the URL matches the sidebar/menu label `Scanning` (previously the menu said "Scanning" but the URL still read `registscans`).
- Moved the route directory `src/app/manage/registscans/` → `src/app/manage/scannings/` (`page.jsx`, `RegistScanClient.jsx`, `[id]/page.jsx`, `create/page.jsx`, `edit/[id]/page.jsx`).
- Updated every internal link: both sidebars (`layout/Sidebar.jsx`, legacy `sidebar.jsx`), back buttons and `router.push` calls inside the module, and the back links from `manage/scanprods` and `manage/scanprods/history`.
- Added permanent redirects in `next.config.mjs`: `/manage/registscans` → `/manage/scannings` and `/manage/registscans/:path*` → `/manage/scannings/:path*`, so old bookmarks keep working.

## Affected Areas
- `src/app/manage/registscans/**` → `src/app/manage/scannings/**` (renamed).
- `src/components/layout/Sidebar.jsx`, `src/components/sidebar.jsx` — `href` updated.
- `src/app/manage/scanprods/page.jsx`, `src/app/manage/scanprods/history/HistoryClient.jsx` — back links updated.
- `next.config.mjs` — two new redirects.
- Tests/e2e: `test/page-container.test.mjs`, `test/datatable.test.mjs`, `e2e/registscan-crud.spec.js`, `e2e/live-crud.spec.js` (URLs and expected redirects).
- Docs: `docs/references/datatable.md`, `docs/references/input.md`.

## Verification
- `npm test` — 112 passed, 0 failed.
- `npm run build` — succeeded; `.next/app-path-routes-manifest.json` lists `manage/scannings` and no `manage/registscans`.
- `curl -I http://localhost:3000/studio/manage/registscans` (dev server) — 308 to `/studio/manage/scannings`, following it returns 200 and the page renders title `Scanning`.
- `npm run lint` — not usable: pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request.

## Notes
- Backend API endpoints (`/api/registscan*`) are unchanged — only the frontend route was renamed.
- Internal identifiers still say `registscan` (sidebar menu `id`, i18n key `sidebar.registscan`, component names) since they are not user-visible; renaming them would be a separate, purely internal cleanup.
