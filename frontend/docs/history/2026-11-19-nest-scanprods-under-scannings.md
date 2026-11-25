# Nest scanprods Routes Under scannings

Date: 2026-11-19

## Summary
- Moved the production scan console and its history from the `scanprods` tree into the `scannings` resource so the whole Pemindaian feature follows one CRUD URL ladder: `/manage/scannings` (list), `/manage/scannings/create`, `/manage/scannings/[id]`, `/manage/scannings/edit/[id]`, plus `/manage/scannings/scan` (session-based scan console), `/manage/scannings/history`, and `/manage/scannings/history/[id]`.
- Deleted `src/app/manage/scanprods/[id]/page.jsx`, a tracked 0-byte file that rendered nothing (dead route).
- Added permanent redirects in `next.config.mjs` because the mapping is not a plain prefix rename: `/manage/scanprods` → `/manage/scannings/scan`, `/manage/scanprods/history(:path*)` → `/manage/scannings/history(:path*)`, and a catch-all `/manage/scanprods/:path*` → `/manage/scannings` for the removed dead route. Specific sources are listed before the catch-all.
- The scan console still reads `id_regist` from `sessionStorage`; only URLs and file paths changed, no session or scanning logic was touched.

## Affected Areas
- `src/app/manage/scanprods/` → `src/app/manage/scannings/scan/page.jsx` and `src/app/manage/scannings/history/` (`page.jsx`, `HistoryClient.jsx`, `[id]/page.jsx`) via `git mv`; `scanprods/[id]/page.jsx` removed.
- Internal links: `src/app/manage/scannings/RegistScanClient.jsx` (Scan + Riwayat pushes), `src/app/manage/scannings/[id]/page.jsx` (2 pushes), `src/app/manage/scannings/history/HistoryClient.jsx` (3), `src/app/manage/scannings/history/[id]/page.jsx` (2), `src/app/upload/production/page.jsx` (back button).
- `next.config.mjs` — four new permanent redirects.
- Tests: `test/andon-scan.test.mjs` (component path), `test/page-container.test.mjs` (route list + title paths), `test/datatable.test.mjs` (list-route path).
- E2E specs (URLs only, not executed): `e2e/scanprod.spec.js`, `e2e/scanprod-history.spec.js`, `e2e/registscan-crud.spec.js`, `e2e/live-crud.spec.js`.
- `docs/references/datatable.md` — DataTable page list.

## Verification
- `npm test` — 113 passed, 0 failed.
- `npm run build` — succeeded; route manifest lists `/manage/scannings/scan`, `/manage/scannings/history`, `/manage/scannings/history/[id]` and no `scanprods` entries.
- `grep -rn scanprods src/ test/ e2e/ docs/references/` — no matches left.
- Live redirect checks against `npx next start -p 3005`: `/studio/manage/scanprods` → 308 → `/studio/manage/scannings/scan` (200); `/studio/manage/scanprods/history` → 308 → `/studio/manage/scannings/history` (200); `/studio/manage/scanprods/history/hist-1` → 308 → `/studio/manage/scannings/history/hist-1` (200); `/studio/manage/scanprods/whatever` → 308 → `/studio/manage/scannings` (200); all three new routes return 200 directly.
- `npm run lint` — not usable: pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request; specs updated to the new URLs.

## Notes
- Old bookmarked/shared `scanprods` URLs stay alive through the permanent redirects.
- `docs/history/` entries from earlier pluralization work intentionally keep their original `scanprods` text as historical record.
- No backend or API changes.
