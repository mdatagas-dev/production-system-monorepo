# Make Detail Scanning Page Read-Only

Date: 2026-11-19

## Summary
- The Detail Scanning page (`/manage/scannings/[id]`) previously showed an action row with Mulai Scan, Riwayat, Edit, and Hapus buttons plus a delete confirmation dialog. Per request, all of them were removed so the page keeps only the Kembali (back) action in the header — the detail view is now purely informational.
- Removed the now-dead code: `handleDelete`, the delete dialog, and the related imports (`BtnDelete`, `BtnEdit`, `Button`, lucide icons `History`/`ScanBarcode`/`Trash2`/`X`, `useRouter`, `useRef`).

## Affected Areas
- `src/app/manage/scannings/[id]/page.jsx` — action row and delete dialog removed; header keeps `actions={<BtnBack url="/manage/scannings" />}`.
- `test/page-container.test.mjs` — replaced the `Mulai Scan` / `> Riwayat <` assertions with a check that only the back action remains and that `BtnDelete`/`BtnEdit`/`handleDelete` are gone.
- `e2e/registscan-crud.spec.js` — the "views detail and deletes registration record" test was rewritten as "views read-only detail page with only the back action" (delete route mock and dialog steps dropped).

## Verification
- `npm test` — 113 passed, 0 failed.
- `npm run build` — succeeded.
- Browser check against `npx next start -p 3005` with a mocked `/api/registscan` list: the detail page renders the header with only Kembali, and no action buttons remain (collected visible buttons: language switcher only); screenshot reviewed.
- `npm run lint` — not usable: pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request; spec updated to match the new behavior.

## Notes
- Deleting a scanning registration no longer has a UI entry point: the list rows only expose Scan/Riwayat/Edit, and history rows keep their own delete for history entries. If registration deletion is still needed, it should be re-added somewhere deliberately.
- Scan/history shortcuts from the detail page were removed; they remain available from the list rows in the Scanning table.
