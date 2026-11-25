# Audit deletion updates across tables

Date: 2026-11-25

## Summary
- Audited all frontend DELETE callers after the BOM list refresh fix.
- Scan history had the same missing refresh callback: successful PIN-confirmed deletion only changed an alert URL. Connect the existing callback to remove the deleted row and fetch current results without resetting filters.
- Remove the unkeyed shared history cache, refetch when the registration changes, and ignore superseded history responses. This avoids briefly displaying another registration's scans.
- Model, User, and UPH already removed deleted rows and refetched. Fix their pagination when deletion leaves the current page beyond the new last page, preserving query parameters. Invalidate Model/User caches after successful deletion from any filtered page.
- Line and PIN already update their tables on success and restore rows after a rejected delete; no implementation changes needed.

## Affected Areas
- `src/app/manage/scannings/history/HistoryClient.jsx`
- `src/app/master/models/ModelClient.jsx`
- `src/app/master/users/dashboardClient.jsx`
- `src/app/master/uph/page.jsx`
- `e2e/delete-table-sync.spec.js`

## Verification
- Tests use mocked APIs and an isolated temporary production build/server on port 3018; no production data was changed.
- `npx playwright test e2e/delete-table-sync.spec.js --workers=2`: 16 passed, covering successful/rejected deletes in six tables and last-page recovery in four paginated tables.
- `npx playwright test e2e/delete-table-sync.spec.js --workers=1 --grep 'changing registration'`: 1 passed, including a delayed response to verify old registration rows are absent during loading.
- `node --test test/page-container.test.mjs`: 8 passed.
- `npm run build`: completed with the existing ESLint/minimatch default-export error during linting.
- `npm run lint`: blocked by that same existing dependency error.
- `git diff --check`: passed.

## Notes
- No dependency, backend, or API contract changes. Not committed or deployed.
