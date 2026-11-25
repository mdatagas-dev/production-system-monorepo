# DataTable Layout Redesign and Rollout

Date: 2026-11-10

## Summary

- Reworked `DataTable` to match the requested reference layout: search input on the
  top left, "Tampilkan" items-per-page selector on the top right, pagination on the
  bottom left, and a "1–10 dari 15" range label on the bottom right.
- Implemented `itemsPerPage`, `onItemsPerPageChange`, `itemsPerPageOptions`, and
  `totalItems`. These props were already documented in `docs/references/datatable.md`
  but had never been implemented, so the selector and range info did not render.
- Pagination now always renders when `showPagination` is true. Previously it was
  hidden whenever `totalPages <= 1`, so a single-page table showed no controls and no
  range info. Previous/Next are labelled `Sebelumnya`/`Berikutnya` instead of `«`/`»`.
- Sortable headers are now real `<button>` elements with `aria-sort` on the `<th>`.
  They were previously `onClick` handlers on `<th>`, unreachable by keyboard.
- Added a per-column `align` option so action columns can be right-aligned, matching
  the reference.
- Used the literal `#20277D` for the active page button, active sort icon, and input
  focus border. The DaisyUI `corporate` theme overrides `--color-primary`, so
  `bg-primary` rendered as DaisyUI blue (`oklch(58% 0.158 241.966)`) rather than the
  brand navy required by `DESIGN.md`. `Header.jsx` and `Sidebar.jsx` already use this
  same workaround.
- Wired `bomlist`, `registscan`, and `modeltv` to the backend's `total` and
  `totalPages` fields. They previously computed `totalPages` from `data.length`, which
  is only the current page's length, so the value was always 1 and paging was broken.
  Default page size on those pages changed from 7 to 10 to match the selector options.

## Affected Areas

- `src/components/DataTable.jsx` — rewritten layout, new props, accessible sorting.
- `src/lib/datatable.mjs` — new; pure `getPageNumbers` / `getDisplayRange` helpers and
  `DEFAULT_ITEMS_PER_PAGE_OPTIONS`.
- `test/datatable.test.mjs` — new; unit tests for the helpers.
- `src/app/bomlist/BomlistClient.jsx`, `src/app/registscan/RegistScanClient.jsx`,
  `src/app/modeltv/ModelTVClient.jsx` — pass real `totalItems` / `totalPages`, add the
  items-per-page handler, right-align action columns.
- `docs/references/datatable.md` — updated layout diagram, props, column `align`,
  helper and backend-contract sections, corrected stale examples.
- `src/app/line/page.jsx` — unchanged; it sets `showSearch={false}` and
  `showPagination={false}`, and still renders correctly.

## Verification

- `node --test test/datatable.test.mjs` — 6 tests pass.
- `npm run build` — compiles successfully (after `npm run clean`; a stale `.next`
  directory caused a spurious `/api/TCL/production` page-data error on the first run).
- `npm run lint` — fails with `The requested module 'minimatch' does not provide an
  export named 'default'`. Verified pre-existing by stashing the changes and
  re-running; also noted in the 2026-11-09 DataTable history entry.
- Manual browser verification against a temporary local-only preview route using mock
  data, driven with Playwright at 1440px, 820px, 600px, and 390px:
  - Paging: page 1 shows `1–10 dari 15` with Previous disabled; page 2 shows
    `11–15 dari 15` with Next disabled.
  - Sorting via the header button updates rows and `aria-sort`, and is keyboard
    focusable.
  - Items-per-page 10 → 25 re-renders 15 rows and updates the range.
  - Search narrows to `1–1 dari 1`; a no-match search shows `Tidak ada data` and
    `0 dari 0`.
  - Active page button computes to `rgb(32, 39, 125)` (#20277D).
  - No console errors. At narrow widths the toolbar stacks and the table scrolls
    inside its own container without the page overflowing horizontally.
- Not verified against the live API: the backend requires a login session that was not
  available in this environment, so the three wired pages were not exercised with real
  data. The `total` / `totalPages` field names were confirmed from
  `be-production-v2/src/routes/{bomlist,model,rgscan}.js` and `be-production-v2/API.md`.

## Notes

- Pre-existing issue, not addressed here and unrelated to this change: at mobile
  widths the sidebar occupies a fixed 272px of a 390px viewport, leaving ~118px for
  page content. Reproduced on `/dashboard` and `/uph`, which do not use DataTable.
  Fixing it belongs to the layout components.
- A temporary preview route was created at `src/app/datatable-preview/page.jsx` for
  visual verification. Deleting it was blocked by the sandbox, so it is still on disk
  and must be removed before committing; it is mock-data only and is not linked from
  any navigation.
- `src/hooks/useDataTable.js` still defaults to 7 items per page and was left
  unchanged; no page currently uses it.

## Follow-up: focus fix and rollout (same day)

### Search input lost focus after one character

`DataTable` returned early with a spinner while `isLoading` was true. That
unmounted the whole card, including the focused search input, so typing one
character moved focus to `<body>` and every following keystroke was dropped
(reproduced: value stayed `"D"` when typing `"Dell"`). The spinner now renders as
a row inside `<tbody>`, keeping the toolbar mounted. Verified: focus stays on the
input and `"Dell"` is entered in full.

### Sorting

Client-side sorting was enabled on `/line` only, which loads every row at once
with no server pagination, so sorting the full set is correct there. Added
`sortRows` / `compareValues` to `src/lib/datatable.mjs` (nullish values last,
locale- and numeric-aware, non-mutating) with unit tests.

Sorting was **not** enabled on `bomlist`, `registscan`, `modeltv`, or the pages
converted below: those are server-paginated and the backend takes no sort
parameter (`orderBy` is hardcoded in `be-production-v2/src/routes/`), so client
sorting would only reorder the visible page and misrepresent the data. The user
decided to drop sorting rather than change the backend.

### Rolled DataTable out to the remaining list tables

Converted, replacing bespoke `<table>` markup plus the legacy `Pagination` and
`SearchComp` components:

- `src/app/uph/page.jsx`
- `src/app/auth/dashboard/dashboardClient.jsx`
- `src/app/dashboard/datascan/page.jsx`
- `src/app/scanprod/history/HistoryClient.jsx`
- `src/app/pin/create/page.jsx` (no search/pagination; endpoint returns all rows)
- `src/app/upload/production/page.jsx` (columns derived from the uploaded sheet)

Each now passes the backend's `total` / `totalPages`, so paging reflects the full
dataset rather than the current page's length. Default page size is 10. Blocking
full-page spinners were removed in favour of DataTable's in-table loading row.
`src/components/pagination.jsx` and `src/components/searching.jsx` are no longer
imported anywhere, but were left in place rather than deleted as out-of-scope.

### Deliberately not converted

- `src/app/dashboard/page.jsx` — pivot table whose headers are data (models) and
  whose cells are an hour × model matrix; DataTable needs fixed columns.
- `src/app/display/page.jsx` — full-screen factory display with its own dark
  theme, custom CSS, and auto-scroll; it bypasses the main layout by design.
- `src/app/registscan/create/page.jsx` — four-row confirmation table inside a
  modal, not a data list.
- `src/components/sidebar.jsx` — a label layout, not a data table, and the file is
  unused (`src/components/layout/Sidebar.jsx` is the active one).

### Follow-up verification

- `node --test test/datatable.test.mjs` — 12 tests pass.
- `npm run build` — compiles successfully, 30/30 static pages.
- Browser check of all six converted pages with mocked API responses: column
  counts, 10 rows, search box, items-per-page selector, and `1–10 dari 42` range
  all render correctly, with no page errors. `/pin/create` correctly shows no
  search or pagination.
- Still not verified against the live API, for the same missing-session reason.
