# Scanning BOM picker

Date: 2026-11-25

## Summary
- Replace manually entered batch and PO with a searchable BOM selection scoped to the selected base model. Options identify both batch and PO; read-only fields submit their exact values using the existing API contract.
- Deduplicate matching model/batch/PO tuples, load every BOM page, preserve selections across unit changes within a model, and clear them when the base model changes.
- Restore the matching active BOM on edit. Show loading, empty, and failed-load guidance, and require an active selection before saving.

## Affected Areas
- `src/components/form/formRegisScan.jsx`
- `e2e/registscan-crud.spec.js`: cover create payload, PO disambiguation, keyboard search, model changes, mobile selection, pagination, load failures, and edit restoration. Refresh stale localized labels and mock the profile refresh request.
- `docs/references/input.md`: document the selection flow.

## Verification
- `node --test test/pcb-field-visibility.test.mjs test/select-search.test.mjs`: 13 passed.
- `npm run build`: completed; the workspace build emitted the existing ESLint/minimatch import error during linting.
- `npm run lint`: blocked by `The requested module minimatch does not provide an export named default`.
- Browser tests used a temporary source copy with shared installed dependencies and a separate production build/server on port 3016, avoiding the running development server's build cache.
- `npx playwright test e2e/registscan-crud.spec.js --workers=2`: 9 passed, 1 unrelated history-navigation failure (redirected to dashboard).
- `npx playwright test e2e/registscan-crud.spec.js --workers=2 --grep-invert 'reads registscan list'`: 9 passed.
- `git diff --check`: passed.

## Notes
- No backend contract changes, dependency changes, deployment, or database writes.
