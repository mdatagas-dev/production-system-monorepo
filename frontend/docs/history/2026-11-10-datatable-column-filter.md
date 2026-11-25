# DataTable Column Filtering

Date: 2026-11-10

## Summary
- `DataTable` now renders a filter `<Select>` beside the search input for every column marked `filterable: true`.
- Options are derived automatically from the unique values in `data` (via `column.filterValue(value, row)` when the cell is a boolean or nested object) and filter the rendered rows client-side.

## Affected Areas
- `src/lib/datatable.mjs`: added `getFilterOptions` and `filterRows`.
- `src/components/DataTable.jsx`: renders filter selects next to the search input and applies `filterRows` before rendering/selecting rows.
- Enabled `filterable: true` on categorical columns in:
  - `src/app/modeltv/ModelTVClient.jsx` (Brand, Product, Unit Type)
  - `src/app/bomlist/BomlistClient.jsx` (Model)
  - `src/app/registscan/RegistScanClient.jsx` (Mode, Model, Line — backed by server query params `is_rework`, `model`, `unit_type`, `subline` on `GET /registscan` with master `/model` and `/line` options)
  - `src/app/auth/dashboard/dashboardClient.jsx` (Departement, Section, Role)
  - `src/app/uph/page.jsx` (Model, Line)
  - `src/app/dashboard/datascan/page.jsx` (Model, Line)
  - `src/app/upload/production/page.jsx` (Status)
- `docs/references/datatable.md`: documented `filterable`, `filterValue`, `getFilterOptions`, and `filterRows`.
- `test/datatable.test.mjs`: added 2 tests for option extraction and row filtering.

## Verification
- `node --test test/datatable.test.mjs`: 14 passed, 0 failed.
- `npx next build`: succeeded.
- `npx prettier --write` run on all touched files.
- `npm run lint` (pre-existing `minimatch` export error) and manual browser verification: not run.

## Notes
- On server-paginated pages, filter options and filtering apply to the currently loaded page (`data`), matching the existing client-side sorting behavior noted in `docs/references/datatable.md`.
