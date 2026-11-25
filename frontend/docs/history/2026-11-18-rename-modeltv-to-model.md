# Rename ModelTV to Model

Date: 2026-11-18

## Summary

- Renamed every frontend reference of `modeltv`/`ModelTV` to `model`, covering
  the App Router route folder, component/file names, function/variable names,
  in-app links, unit tests, e2e specs, and current reference docs. The backend
  API endpoints (`/model`) were already correct and untouched.
- Route segment follows the repo's plural convention (like `bomlists`,
  `lines`, `users`): folder `src/app/master/models/`, URL `/master/models`.
  Code identifiers stay singular (`ModelClient`, `ModelPage`).

## Affected Areas

- Route folder: `src/app/master/modeltvs/` → `src/app/master/models/` (route is
  now `/master/models`; old `/master/modeltvs` URLs 404 — no redirect added,
  consistent with the earlier pluralize-routes rename).
- File: `ModelTVClient.jsx` → `ModelClient.jsx`; component `ModelTVClient` →
  `ModelClient`, page wrapper `ModelTVPage` → `ModelPage`.
- All `/master/modeltvs` strings (router.push, BtnBack/BtnDetail/BtnEdit/BtnCreate
  urls, search/pagination links) → `/master/models` in create, edit, detail, and
  list pages.
- Sidebar links: `src/components/sidebar.jsx`, `src/components/layout/Sidebar.jsx`.
- Unit tests: `test/page-container.test.mjs`, `test/datatable.test.mjs`
  (file-path strings and route regexes).
- e2e: `e2e/modeltv-crud.spec.js` → `e2e/model-crud.spec.js` (all goto/URL
  assertions), `e2e/live-crud.spec.js` (model routes). The model-crud detail
  test was also aligned with the current UI: delete now happens from the table
  row, since the detail page no longer has edit/delete buttons.
- Docs (current references only): `docs/references/datatable.md`,
  `docs/references/input.md`, `docs/references/button.md`. Older
  `docs/history/*` entries were left as historical records.

## Verification

- `npm test` — 106/106 pass.
- `npm run build` — compiles successfully; generated routes show
  `/master/models`, `/master/models/[id]`, `/master/models/create`,
  `/master/models/edit/[id]`.
- `npm run lint` — not run; it still fails on the pre-existing `minimatch`
  export error (unrelated).
- e2e not run (per request); specs were kept consistent but not executed.

## Notes

- No dependency or API contract changes.
