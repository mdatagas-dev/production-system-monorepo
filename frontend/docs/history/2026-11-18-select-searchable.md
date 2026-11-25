# Searchable Select Option

Date: 2026-11-18

## Summary

- Added an opt-in `searchable` prop to the shared custom `Select`: when the
  dropdown opens, the select field itself becomes the search input (no
  separate box inside the popup) and filters options by label
  (case-insensitive), so selects backed by relational/dynamic data stay
  usable when the list grows.
- Rule applied per call site: only **Model and Line** get `searchable`, both
  in form inputs and in DataTable filter columns (via a per-column
  `searchable` flag). Everything else — product, unit type, roles, OKE/NO,
  serial settings, items-per-page — stays search-free.
- Filter logic lives in a pure helper so it is testable without a DOM.

## Affected Areas

- `src/lib/selectSearch.mjs` — new; `filterSelectOptions(options, query)`.
- `src/components/common/Select.jsx` — new `searchable` (default `false`)
  and `searchPlaceholder` (default `"Cari..."`) props. While open, the trigger
  button is replaced by the select's own text input (same sizing/border), so
  typing happens directly in the field; the popup stays a plain listbox of the
  filtered rows. Keyboard handling (`Arrow`/`Enter`/`Space`/`Escape`/`Tab`),
  `aria-activedescendant`, and the empty state operate on the filtered list;
  type-to-search opens the closed trigger with the typed character; query
  resets on close; focus returns to the trigger after keyboard/mouse picks
  (outside clicks keep focus on the clicked target). The field's width is
  frozen to the trigger's measured width while open, so fit-content selects
  do not jump wider when the input replaces the button. The hidden `<select>`,
  `FormData` submission, and `onChange` contract are unchanged.
- `searchable` enabled on Model/Line call sites only: `formUph` (Model, Line),
  `manage/repairs` (Model input), DataTable filter columns for Model and Line
  in `master/bomlists`, `master/uph`, `manage/datascans`,
  `manage/registscans` (new per-column `searchable` flag passed through by
  `DataTable`).
- Left without search: `formModel` (Product, Unit type),
  `formRegisScan` (Unit type), `formUser` (roles), `formScanView` (OKE/NO),
  `tools/serial-debug` (baud rate, etc.), DataTable items-per-page and all
  other filter columns.
- `test/select-search.test.mjs` — new; 6 tests for the filter helper.
- `docs/references/input.md` — documents the new props and when to use them.

## Verification

- `node --test test/select-search.test.mjs` — 6/6 pass.
- `npm test` — 106/106 pass (includes the 6 new tests).
- `npm run build` — compiles successfully.
- `npm run lint` — still fails on the pre-existing `minimatch` export error
  (unchanged from earlier history entries).
- Interactive browser walkthrough was skipped by request; not verified in a
  live session, so the search popup has not yet been exercised end to end.

## Notes

- No dependency changes.
- e2e specs that open Product/Unit type comboboxes were not run; while open the
  search input keeps the field label as its accessible name (`aria-labelledby`),
  so `getByRole("combobox", { name: "Product" })` still resolves — to the input
  instead of the button.
