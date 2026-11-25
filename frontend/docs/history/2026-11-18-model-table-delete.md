# Model Table Delete Button

Date: 2026-11-18

## Summary

- The Model table now shows a delete icon button per row (Detail, Edit,
  Delete), with the same confirm dialog used by the User and UPH tables.
- The Model detail page no longer has edit/delete buttons or its confirm
  dialog — it is a read-only view; editing and deleting happen from the table.

## Affected Areas

- `src/app/master/models/ModelClient.jsx` — added `BtnDelete` + confirm
  dialog and a `handleDelete` (optimistic row removal, silent refetch to
  reconcile totals, success toast "Model berhasil di hapus"). The list fetch
  was extracted from the mount effect into `fetchData(silent)` so it can be
  reused after a delete, mirroring `master/users`.
- `src/app/master/models/[id]/page.jsx` — removed the Edit/Delete buttons,
  the confirm dialog, `handleDelete`, and their now-unused imports/refs.
- `e2e/live-crud.spec.js` — test 4 deletes from the table row instead of the
  detail page (detail assertions kept).

## Verification

- `npm test` — 106/106 pass.
- `npm run build` — compiles successfully.
- `npm run lint` — still fails on the pre-existing `minimatch` export error.
- e2e not run (per request); the updated spec was not executed.

## Notes

- No dependency changes.
