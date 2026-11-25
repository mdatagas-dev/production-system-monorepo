# Remove Duplicate Record Scan Menu and Titles

Date: 2026-11-19

## Summary
- Removed the duplicate sidebar menu item `Record Scan` (`id: "scan"`), which pointed to the same `/manage/registscans` route as `Scanning`. Menu access for the `it` role is now merged into the `Scanning` item as `roles: ["ppc", "it"]`.
- Unified page titles to `Scanning` and removed the role-based `role === "ppc"` title switching on the registscan list/detail/create/edit pages and the scanprod history list/edit pages (`Detail Scanning`, `Tambah Scanning`, `Edit Scanning`, `Riwayat Scanning`, `Edit Riwayat Scanning`).
- Dropped the now-unused `userRole` reads (`localStorage` role checks) from those pages.
- Removed the `Record Scan` entry from `PageContainer.jsx` `TITLE_KEYS`, the `sidebar.scan` translation key (`id` and `en`), and the `Database` sidebar icon mapping.

## Affected Areas
- `src/components/layout/Sidebar.jsx` — deleted the `scan` menu item; `registscan` roles are now `["ppc", "it"]`.
- `src/components/sidebar.jsx` — legacy sidebar kept in sync (same item removal and roles).
- `src/components/layout/PageContainer.jsx` — `TITLE_KEYS` no longer maps `Record Scan`.
- `src/lib/i18n.mjs` — removed `sidebar.scan` from both languages.
- `src/app/manage/registscans/` (`page.jsx`, `RegistScanClient.jsx`, `[id]/page.jsx`, `create/page.jsx`, `edit/[id]/page.jsx`), `src/app/manage/scanprods/page.jsx`, `src/app/manage/scanprods/history/` (`page.jsx`, `HistoryClient.jsx`, `[id]/page.jsx`) — fixed titles, dropped role-based title logic.
- Tests: `test/datatable.test.mjs`, `test/i18n.test.mjs`, `test/page-container.test.mjs`.
- E2E specs: `e2e/sidebar-menu-order.spec.js`, `e2e/registscan-crud.spec.js`, `e2e/scanprod.spec.js`, `e2e/scanprod-history.spec.js`, `e2e/live-crud.spec.js` (expected headings/menu updated).

## Verification
- `npm test` — 112 passed, 0 failed.
- `npm run build` — succeeded, no errors.
- `npm run lint` — not usable: fails before linting with the pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request; specs were updated to match the new titles/menu.

## Notes
- No dependency updates, no breaking API changes.
- `src/components/sidebar.jsx` is not imported by the app but is maintained in sync with `layout/Sidebar.jsx` by repository convention.
