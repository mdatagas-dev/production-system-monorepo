# Move Data Scan Export to Scanning

Date: 2026-11-24

## Summary
- Remove Data Scan from both sidebars and replace its page with a permanent redirect to Scanning.
- Add an Excel export action to Scanning rows. Production retains the former model/unit/order/PO/line grouping; rework uses the selected registration's full history so it cannot accidentally export production records.
- Preserve loading feedback, reject empty/error responses, sanitize filenames, and load the spreadsheet module only when exporting.
- QC can enter Scanning and export, with create/detail/edit/scan/history controls hidden. Direct management URLs redirect QC to the list. Admin and existing operator controls remain available.
- Companion backend changes allow QC to list registrations from other users and reject QC registration/scan mutations. Other roles keep their existing list scope.

## Affected Areas
- Scanning client, authentication layout guard, both sidebars, and `next.config.mjs` redirects.
- Remove `src/app/manage/datascans/page.jsx` and its obsolete E2E spec; add `e2e/scanning-export.spec.js`.
- Update sidebar expectations, page-container checks, README, and DataTable references.

## Verification
- Frontend checks used `/tmp/production-login-check.DovCJk`, an isolated copy sharing installed dependencies, without changing the existing development server's build output.
- `npm test`: 120 passed.
- `npm run dev -- -p 3005` with `npx playwright test e2e/scanning-export.spec.js e2e/sidebar-menu-order.spec.js e2e/login.spec.js --workers=1`: 21 passed.
- `npm run build`: exit 0; the pre-existing minimatch ESLint dependency error remains during its lint stage. Scanning first-load JavaScript is 130 kB with the spreadsheet dependency loaded on demand.
- `npm run lint`: blocked by the existing `The requested module 'minimatch' does not provide an export named 'default'` dependency error.
- `npx playwright test e2e/scanning-export.spec.js e2e/sidebar-menu-order.spec.js e2e/login.spec.js e2e/studio-prefix.spec.js --workers=1` against the production build: 23 passed. Covers real workbook contents, exact export filters, rework isolation, errors/empty results, current/legacy QC roles, direct URL restrictions, retained admin controls, bilingual navigation, and login regressions.
- After adding sidebar collapse to the mobile check, `npx playwright test e2e/scanning-export.spec.js --grep mobile --workers=1`: 1 passed, including keyboard-triggered download.
- Reviewed desktop QC screenshot; export is the only row action. Mobile/tablet checks use the existing table scrolling and sidebar toggle.
- Companion backend `npm test`: 24 passed, 2 disposable-database integration tests skipped because their opt-in database variables were unset.
- `git diff --check`: passed in both repositories.

## Notes
- No production data was changed; browser API responses and backend query results were mocked for the new checks.
- Rebuild/restart the frontend and restart the backend to activate the complete change. No schema migration or dependency update is required.
