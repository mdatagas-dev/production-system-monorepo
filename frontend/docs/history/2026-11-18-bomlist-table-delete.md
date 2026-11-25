# Move BOM List Edit/Delete to Table

Date: 2026-11-18

## Summary
- Removed the Edit and Delete buttons (and the delete confirm dialog) from
  the BOM List detail page — it is now a read-only view, matching the
  pattern already used by `master/models`.
- Added a Delete action to the BOM List table's action column, alongside
  the existing Detail and Edit buttons. Delete reuses the PIN-gated
  `ModalConfirm` component, the same pattern already used by
  `manage/scanprods/history`, since BOM list deletion requires PIN
  authorization (unlike Model, which uses a plain confirm dialog).

## Affected Areas
- `src/app/master/bomlists/BomlistClient.jsx` — added `BtnDelete` to the
  action column, a `selectedEndpoint` state to target the right row's
  delete endpoint, and the `ModalConfirm` dialog + `rowKey="id"` on
  `DataTable`.
- `src/app/master/bomlists/[id]/page.jsx` — removed `BtnEdit`, `BtnDelete`,
  `ModalConfirm`, and their now-unused imports.
- `e2e/bomlist-crud.spec.js` — split the old "views BOM detail and deletes
  it" test into a read-only detail view test and a table-row delete test.
- `e2e/live-crud.spec.js` — test 6 now deletes the created BOM record from
  the table row instead of from the detail page.

## Verification
- `npm test` — 112/112 pass.
- `npm run build` — compiles successfully.
- `npm run lint` — fails on the pre-existing `minimatch` export error
  (unrelated to this change, same failure noted in
  `2026-11-18-model-table-delete.md`).
- `npm run dev` / e2e not run (per request); updated specs were not
  executed against a live backend.
