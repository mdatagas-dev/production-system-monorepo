# Show Error Toast on Invalid/Expired/Empty PIN During BOM List Delete

Date: 2026-11-18

## Summary
- Fixed a bug where deleting a BOM list record with a wrong, expired, or
  empty PIN failed silently: `ModalPin.validatePin` resolved its promise
  with plain `false` on a backend rejection (and never resolved at all if
  `fetchWithAuth` threw), so `ModalConfirm.handleDelete` just returned with
  no feedback to the user — the row stayed, no toast appeared, and nothing
  in the console explained why.
- `ModalPin` now resolves with `{ error }` (carrying the backend's message,
  e.g. "Pin tidak sesuai") when the PIN is invalid/expired/empty, or when
  the compare request itself fails. Cancelling the PIN modal still resolves
  `false` with no toast.
- `ModalConfirm` now renders an `AlertError` toast for that `{ error }`
  case, and also for a failed delete request (previously only
  `console.log`ged) or a thrown `fetchWithAuth` exception.

## Affected Areas
- `src/components/modal/pin.jsx` — `validatePin` resolves `{ error }`
  instead of swallowing the failure as `false`.
- `src/components/modal/modal.jsx` — `handleDelete` surfaces PIN and
  delete-request errors via `AlertError` instead of only `console.log`.
  This component is shared by `master/bomlists` (`BomlistClient.jsx`) and
  `manage/scanprods/history` (`HistoryClient.jsx`), so both delete flows
  get the toast.
- `e2e/bomlist-crud.spec.js` — added "shows an error toast and does not
  delete when the PIN is wrong or expired", and fixed pre-existing
  localized-button selectors (`Delete`/`Submit` text never matched the
  Indonesian "Hapus"/"Submit" buttons actually rendered, so the delete
  tests never ran to completion before).

## Verification
- `npm test` — 112/112 pass.
- `npm run build` — compiles successfully.
- `npm run lint` — fails on the pre-existing `minimatch` export error
  (unrelated, same as noted in `2026-11-18-bomlist-table-delete.md`).
- `npx playwright test e2e/bomlist-crud.spec.js` — 4/6 pass, including the
  new PIN-error test and the read-only detail test. The 2 failures
  ("creates a new BOM list record", "edits an existing BOM list record")
  are pre-existing and reproduce identically on the prior commit
  (`c3baf11`) without this change: they assert English button/title text
  ("Create", "Edit Bomlist") against the Indonesian UI ("Tambah", "Ubah
  Bomlist"), unrelated to this fix.
