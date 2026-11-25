# Fix Page Container Test Paths After Menu Grouping

Date: 2026-11-17

## Summary
- `test/page-container.test.mjs` still referenced the pre-grouping flat routes (`modeltv/*`, `bomlist/*`, `auth/dashboard/*`, `registscan/*`, `scanprod*`) and the old `/auth/dashboard`, `/modeltv`, `/bomlist` redirect targets, even though the sidebar/menu grouping work had already moved these pages under `master/` and `manage/` (confirmed via `git status`: those moves are untracked/modified source changes already present, not part of this fix).
- Updated the test's page list and `router.push` regex assertions to the current grouped paths (`master/modeltv/*`, `master/bomlist/*`, `master/accound/*`, `manage/registscan/*`, `manage/scanprod*`) so the suite verifies the routes that actually exist.

## Affected Areas
- `test/page-container.test.mjs` — path list and alert-redirect assertions only; no application code changed.

## Verification
- `npm test`: 100 passed, 0 failed (previously 2 failing on stale paths).
- `npm run build`: exit 0; existing minimatch ESLint export error remains in `npm run lint` (pre-existing, unrelated).
- `npx playwright test e2e/sidebar-menu-order.spec.js e2e/studio-prefix.spec.js --workers=1`: 4 passed.

## Notes
- No route, sidebar, or UI changes were made here — the actual menu-grouping (dashboard → `master/accound`, etc.) was already implemented in the working tree; this change only corrects the test file that had drifted out of sync with it.
