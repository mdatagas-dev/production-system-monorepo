# Pluralize Frontend Module Routes

Date: 2026-11-17

## Summary
- Pluralized frontend route segments under `src/app/master`, `src/app/manage`, and `src/app/system` to follow REST convention, per request ("biasanya url tuh plural").
- Routes changed:
  - `/master/user` → `/master/users` (continuing the module rename from the prior history entry)
  - `/master/bomlist` → `/master/bomlists`
  - `/master/modeltv` → `/master/modeltvs`
  - `/master/line` → `/master/lines`
  - `/manage/registscan` → `/manage/registscans`
  - `/manage/repair` → `/manage/repairs`
  - `/manage/scanprod` → `/manage/scanprods` (including nested `/manage/scanprod/history` → `/manage/scanprods/history`)
  - `/manage/datascan` → `/manage/datascans`
  - `/system/pin/create` → `/system/pins/create`
  - `/system/changelog` → `/system/changelogs`
- `/master/uph` left unchanged (unit/acronym, pluralizing it to "uphs" is unnatural — confirmed with user).
- Component/file names (`BomlistClient`, `ModelTVClient`, `RegistScanClient`, `HistoryClient`, `formBomlist.jsx`, etc.), backend API endpoint paths (`${apiBaseUrl}/bomlist`, `/line`, `/model`, `/registscan`, `/repair`, `/rdps`, `/pin`, `/users`), and i18n translation keys/sidebar `id`/`label` fields were left untouched — only frontend route path segments (folder names, `router.push`, `href`/`url` props, e2e `page.goto`/`toHaveURL`, and file-path string literals in unit tests) were changed.

## Affected Areas
- App Router folders renamed: `src/app/master/{bomlist,modeltv,line}`, `src/app/manage/{registscan,repair,scanprod,datascan}`, `src/app/system/{pin,changelog}` → their plural equivalents.
- `src/components/layout/Sidebar.jsx`, `src/components/sidebar.jsx` — `href` fields updated for all 9 modules (uph untouched).
- Cross-module references updated: `src/app/manage/registscans/**` (links into scanprod), `src/app/manage/scanprods/**` (links back into registscan), `src/app/upload/production/page.jsx` (link into scanprod).
- e2e specs: `bomlist-crud.spec.js`, `modeltv-crud.spec.js`, `line-crud.spec.js`, `registscan-crud.spec.js`, `datascan.spec.js`, `scanprod.spec.js`, `scanprod-history.spec.js`, `pin-crud.spec.js`, `pin-input-limit.spec.js`, `pin-status.spec.js`, `release-logs.spec.js`, `sidebar-menu-order.spec.js`, `studio-prefix.spec.js`, `live-crud.spec.js`.
- Unit tests: `test/datatable.test.mjs`, `test/page-container.test.mjs`, `test/andon-scan.test.mjs`.

## Verification
- `npm test`: 100 passed, 0 failed.
- `npm run build`: exit 0; all 9 pluralized routes generated correctly (`/master/bomlists`, `/master/lines`, `/master/modeltvs`, `/master/users`, `/manage/datascans`, `/manage/registscans`, `/manage/repairs`, `/manage/scanprods`, `/system/changelogs`, `/system/pins/create`); `/master/uph` unchanged; existing minimatch ESLint export error remains (pre-existing, unrelated).
- `npx playwright test` across all affected specs (bomlist, modeltv, line, registscan, datascan, scanprod, scanprod-history, pin-crud, pin-input-limit, pin-status, release-logs, sidebar-menu-order, studio-prefix, uph): several tests failed, but inspection of each failure's page snapshot/error confirms navigation to every new plural route succeeded (sidebar links, `page.goto`, and dynamic detail/edit routes all resolved correctly) — failures are a **pre-existing** locale-default mismatch (tests assert literal English strings like "Create"/"Auth Production" without setting `localStorage.lang`, so the app renders Indonesian by default and the literal-English assertions fail). Confirmed this is unrelated to the route rename: `e2e/uph.spec.js`, which pluralizes nothing (`/master/uph` is untouched), fails with the identical pattern ("Create" button not found because it renders as "Tambah").

## Notes
- The pre-existing locale-default test gap (same one noted in the prior Account→User rename history entry) now affects more specs after this change surfaced them in the same test run; it still needs a separate fix (set `localStorage.lang` explicitly in each spec, or make the app's test-default locale match what the specs assert) and remains out of scope here.
