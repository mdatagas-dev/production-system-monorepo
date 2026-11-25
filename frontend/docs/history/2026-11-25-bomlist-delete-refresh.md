# Refresh BOM list after deletion

Date: 2026-11-25

## Summary
- The PIN confirmation dialog previously navigated to the same list route with an alert parameter after deletion. The list only fetched on page/limit/keyword changes, leaving the deleted row visible.
- Add an optional `onDeleted` callback to the shared confirmation dialog. Existing callers retain their navigation behavior.
- BOM list now removes the confirmed deleted row, updates totals, invalidates its cache, and refetches current results. Deleting the final row on the last page moves to a valid page while preserving search and page-size parameters.
- Ignore superseded list responses so an older request cannot restore stale rows. Normalize pagination query values to numbers for consistent cache behavior.

## Affected Areas
- `src/app/master/bomlists/BomlistClient.jsx`
- `src/components/modal/modal.jsx`
- `e2e/bomlist-crud.spec.js`: assert row disappearance without page refresh; cover final-page deletion, retained filters, API failure, and invalid PIN.

## Verification
- Built an isolated temporary copy with shared installed dependencies to avoid interfering with the running dev server cache.
- `npm run build`: completed; emitted the existing ESLint/minimatch default-export error during linting.
- `npm run lint`: blocked by the same minimatch dependency error.
- `npx playwright test e2e/bomlist-crud.spec.js --workers=2 --grep 'deletes a BOM|previous page|delete API|wrong or expired'`: 4 passed against the isolated production server on port 3017.
- `node --test test/page-container.test.mjs`: 8 passed.
- `git diff --check`: passed.

## Notes
- No API or database changes; no deployment performed.
