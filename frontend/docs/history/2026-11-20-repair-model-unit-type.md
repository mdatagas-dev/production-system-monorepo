# Show Unit Type Beside Model in Repair Table and Form

Date: 2026-11-20

## Summary
- The Repair page (`src/app/manage/repairs/page.jsx`) showed the unit type
  only as a separate "Unit Type" table column, and its create dialog listed
  bare model names in the "Model" select — ambiguous for models with
  several master rows (e.g. `AN05CDG` IDU/ODU).
- Table: the "Model" column now renders the model name next to a colored
  `unit_type` badge (`badgeClass`), matching the pattern already used by
  `datascans` / `RegistScanClient`; the separate "Unit Type" column was
  removed. The column filter uses `displayModel(value, row.unit_type)` so
  filtering still matches on the combined text.
- Create dialog: the "Model" select is now row-based like `formRegisScan` /
  `formBomlist` — each option is one master-model row (`/model`) showing
  the model name plus its `unit_type` badge, sorted by model then unit
  type, and searchable. The select value is the row id; the submitted
  `model` value rides in a hidden `<input name="model">` carrying the
  row's model name, because backend `POST /repair` only stores the model
  name (the `repair` table has no `unit_type` column) — payload unchanged.
- The row-action path ("Tambah repair" on a table row) keeps its read-only
  model input and now shows the row's `unit_type` badge beside it.
- Selection state (`selectedModelId`) resets when the dialog opens and
  after a successful submit.

## Affected Areas
- `src/app/manage/repairs/page.jsx` — Model column render/filter, removed
  Unit Type column, row-based Model select with badge, hidden `model`
  input, badge on the read-only row path, selection reset.

## Verification
- `npm test` — 120 tests pass, 0 fail.
- `npm run build` — compiled successfully.
- Browser check against the production server (`npx next start -p 3005`,
  mocked API): table headers are `No, Model, Brand, Product, Aksi` (no
  Unit Type column) and the Model cell shows `AN05CDG` + `IDU`/`ODU`
  badges while `WM-10` shows none; dialog select options render
  `AN05CDG IDU`, `AN05CDG ODU`, `WM-10`; picking `AN05CDG IDU` sets the
  hidden `model` input to `AN05CDG` and POST `/repair` sends
  `{"model":"AN05CDG", ...}` (name, not row id); the row-action dialog
  shows the read-only `AN05CDG` input with the `IDU` badge. Screenshots
  confirmed the table and both dialog paths.
- Playwright e2e: no repair spec exists; nothing to update.

## Notes
- Frontend only; no API or schema change. `npm run lint` still fails on the
  pre-existing `minimatch` export error (not fixed here).
- The `repair` table does not store `unit_type`, so unit type here is
  display-only; persisting it would need a backend change (out of scope).
