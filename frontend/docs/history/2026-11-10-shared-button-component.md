# Shared Button Component and Rollout

Date: 2026-11-10

## Summary

- Added `src/components/common/Button.jsx`, a single button used across the app.
  `BEST_PRACTICE.md` already names `common/Button.jsx` in its folder structure.
- Rebuilt the existing `src/components/btn/*` helpers as thin wrappers over it, so
  their ~20 call sites pick up the new styling without edits.
- Replaced the remaining hand-rolled buttons across pages, forms, modals, and
  state components.

### Why not DaisyUI `btn`

The DaisyUI `corporate` theme overrides `--color-primary`, so `btn-primary`
rendered as DaisyUI blue (`oklch(0.58 0.158 241.966)`) instead of the brand navy
`#20277D` that `DESIGN.md` requires. `btn-error` also rendered black text on red.
`Button` therefore uses plain Tailwind with literal hex values, the same
workaround already used by `Header.jsx` and `Sidebar.jsx`.

### Issues found and fixed along the way

- `src/components/btn/btnSave.jsx` was an empty 0-byte file; it now exports a
  working submit button.
- `btnDelete.jsx` carried its own hardcoded `/scanview` redirect and a duplicate
  `my_modal_5` dialog. Its API is now `onClick`. Safe to change: the component had
  no callers.
- `danger` variant uses `danger-ink` (`#C0453F`) rather than `danger` (`#E5645E`),
  because white text on the lighter red fails the 4.5:1 contrast in `DESIGN.md`.
- Heights are pinned in absolute px (`h-[44px]` / `h-[36px]`). The project sets
  `html { font-size: 106.25% }`, so rem-based `h-11` rendered 46.75px against the
  44px spec.
- Icon-only buttons collapsed to ~19px wide because `w-fit` was appended after the
  square width class and overrode it. Verified fixed at 36x36.
- Icon-only buttons fall back to their `children` as `aria-label`, so they keep an
  accessible name.
- In `modal.jsx` the buttons sit inside `<form method="dialog">`, where a native
  button defaults to `type="submit"` and closes the dialog. `Button` defaults to
  `type="button"`, so `type="submit"` was set explicitly to preserve that.

## Affected Areas

- New: `src/components/common/Button.jsx`, `docs/references/button.md`.
- Rewritten wrappers: `src/components/btn/{btnCreate,btnEdit,btnDetail,btnBack,btnDelete,btnSave}.jsx`.
- Pages: `uph`, `line`, `pin/create`, `dashboard/datascan`, `scanprod/history`,
  `registscan` (list), `auth/dashboard/[id]`, `modeltv/[id]`, `tools/serial-debug`.
- Forms: `formLine`, `formPin`, `formUser`, `formBomlist`, `formModel`, `formUph`,
  `formRegisScan`, `formScanView`, `formRecord`.
- Others: `modal/modal.jsx`, `modal/pin.jsx`, `state/errorState.jsx`,
  `alert/scanFeedback.jsx`, `searching.jsx`.
- `registscan` list: the two PNG icon buttons (`barcode-scanner.png`,
  `history.png`) became lucide `ScanBarcode` / `History` icon-only buttons, per
  the `DESIGN.md` rule that UI icons come from lucide-react. The PNG files are
  still in `public/` and were not deleted.

## Verification

- `npm run build` — compiles successfully, 30/30 static pages.
- `node --test test/datatable.test.mjs` — 12 tests pass (unchanged by this work).
- Browser check with mocked API responses on `registscan`, `uph`, `auth/dashboard`,
  `dashboard/datascan`, and `line`:
  - No DaisyUI `btn` classes remain in rendered page content.
  - Measured: primary `rgb(32, 39, 125)` on white text, danger `rgb(192, 69, 63)`
    on white text, radius 5px, heights exactly 44px / 36px.
  - Icon-only buttons measure 36x36 and expose `aria-label` ("Scan",
    "Riwayat scan").
  - No page errors.
- `npm run lint` — still fails on the pre-existing `minimatch` export error,
  unrelated to this change.
- Not verified against the live API (no login session available in this
  environment), so button behaviour on real data — notably delete confirmation
  flows — has not been exercised end to end.

## Notes

- Left on DaisyUI deliberately: `display/page.jsx` (`.btn-export` is part of that
  page's self-contained dark factory-display CSS), `scanprod/page.jsx` and
  `weightGate.jsx` (large `btn-ghost` touch targets with bespoke sizing), and
  `pagination.jsx` (no longer imported anywhere).
- `src/app/datatable-preview/page.jsx` is still present from the earlier DataTable
  work; deleting it is blocked by the sandbox and it should be removed before
  committing.

## Follow-up: icon-only table actions with tooltips (same day)

DataTable action columns now use icon-only buttons with a hover/focus tooltip
instead of labelled buttons, which keeps the action column narrow.

- Added `src/components/common/Tooltip.jsx`. It renders through a portal to
  `document.body` with `position: fixed`. This is required, not cosmetic:
  DataTable wraps its table in `overflow-x-auto`, which computes to
  `overflow-y: auto` as well, so a tooltip positioned inside a cell would be
  clipped. Confirmed in the browser before choosing the approach.
- `Button` gained a `tooltip` prop and wraps itself in `Tooltip` whenever it has
  a hint; `iconOnly` buttons default their hint to `children`, so call sites did
  not need to repeat the text.
- `BtnEdit`, `BtnDetail`, and `BtnDelete` now default to `iconOnly`. The two
  detail-page usages (`auth/dashboard/[id]`, `modeltv/[id]`) pass
  `iconOnly={false}` so they keep their labels.
- `dashboard/datascan` Export/Detail buttons became icon-only too.
- `line` action column gained `align: "right"`, matching the other tables; its
  buttons were left-aligned under a right-aligned "Aksi" header.

### Verification

- `npm run build` — compiles successfully, 30/30 static pages.
- `node --test test/datatable.test.mjs` — 12 tests pass.
- Browser, with mocked API data:
  - Tooltip is absent until hover, appears with the right text, and disappears on
    unhover. It also appears on keyboard focus and closes on Escape.
  - Rendered into `BODY` with `position: fixed` and measured fully inside the
    viewport, i.e. not clipped by the table's overflow — including on
    `registscan`, whose table scrolls horizontally.
  - Checked `registscan` (4 actions), `auth/dashboard`, `dashboard/datascan`,
    `bomlist`, `modeltv`, `line`: every action button renders icon-only with a
    populated `aria-label`, at 36x36.
  - No page errors.
- Still not verified against the live API, for the same missing-session reason.
