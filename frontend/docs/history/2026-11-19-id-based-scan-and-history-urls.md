# Add Registration ID to Scan Console and History URLs

Date: 2026-11-19

## Summary
- The scan console and the scan history pages now take the registration id in the URL, consistent with the detail and edit pages, instead of reading it from `sessionStorage.id_regist`:
  - Scan console: `/manage/scannings/scan` → `/manage/scannings/scan/{registId}`
  - History list: `/manage/scannings/history` → `/manage/scannings/history/{registId}`
  - History edit: `/manage/scannings/history/{historyId}` → `/manage/scannings/history/{registId}/{historyId}`
- The backend contract is unchanged: both pages still send the registration id as an HTTP header (`idregist` / `idRegist` on `GET /rdps/scan` and `GET /rdps/history`). Only the frontend source of the id changed from sessionStorage to route params.
- On mount the scan console still writes the URL id into `sessionStorage.id_regist`, because `/upload/production` (reached via the console's Upload button) remains session-based and was out of scope.
- URL handling:
  - `/manage/scanprods` legacy redirects in `next.config.mjs` now all land on `/manage/scannings` (the old URLs never carried a registration id, so a deeper target cannot be reconstructed).
  - Bare `/manage/scannings/scan` and `/manage/scannings/history` get permanent redirects to `/manage/scannings`. Without them these paths would be captured by the dynamic `/manage/scannings/[id]` detail route with `id="scan"`/`"history"`.
  - Old edit links of the shape `/manage/scannings/history/{historyId}` now resolve to the history-list route with the history id as `registId` and degrade to an error state; all in-app entry points were updated.

## Affected Areas
- `src/app/manage/scannings/scan/page.jsx` → `scan/[id]/page.jsx` (`git mv`); reads `useParams().id`, syncs it to sessionStorage for the upload page.
- `src/app/manage/scannings/history/page.jsx` → `history/[registId]/page.jsx` (`git mv`); `HistoryClient.jsx` reads `useParams().registId` for fetch, export, edit link, alert-URL cleanup, and `ModalConfirm` back URL.
- `src/app/manage/scannings/history/[id]/page.jsx` → `history/[registId]/[historyId]/page.jsx` (`git mv`); header, back link, and post-save redirect use `registId`.
- `src/app/manage/scannings/RegistScanClient.jsx` — Scan/Riwayat buttons push the id-based URLs (sessionStorage writes removed; the scan console re-syncs).
- `src/app/upload/production/page.jsx` — back button targets `/manage/scannings/scan/{registration.id}` when known, otherwise the list.
- `next.config.mjs` — legacy `scanprods` ladder retargeted to `/manage/scannings`; new permanent redirects for bare `/manage/scannings/scan` and `/manage/scannings/history`.
- Tests: `test/andon-scan.test.mjs` (file path, `next/navigation` `useParams` shim, `sessionStorage.setItem` stub), `test/page-container.test.mjs`, `test/datatable.test.mjs` (route/title paths).
- E2E specs updated (not run by request): `scanprod.spec.js`, `registscan-crud.spec.js`, `scanprod-history.spec.js`, `live-crud.spec.js`.
- `docs/references/datatable.md` — DataTable page list path updated.

## Verification
- `npm test` — 113 passed, 0 failed.
- `npm run build` — succeeded; manifest shows `/manage/scannings/scan/[id]`, `/manage/scannings/history/[registId]`, `/manage/scannings/history/[registId]/[historyId]`, and no bare `/scan` or `/history` routes.
- Live server checks (`npx next start -p 3005`): bare `/studio/manage/scan(nings)/scan` and `/history` redirect to the list; legacy `/studio/manage/scanprods(:path*)` redirects land on `/manage/scannings`; direct `/studio/manage/scannings/scan/reg-1` and `/studio/manage/scannings/history/reg-1` render (mocked APIs, screenshot reviewed).
- `npm run lint` — not usable: pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request; specs updated to the new URLs.

## Notes
- `/upload/production` still reads `sessionStorage.id_regist`; converting it to an id-based URL would be a follow-up.
- Registration deletion still has no UI entry point (removed from the detail page earlier this session).
