# Shared Input Components and Rollout

Date: 2026-11-10

## Summary

Added shared form controls and rolled them out across the app, following the
login form and DataTable search box as the reference style.

- `src/components/common/Input.jsx` — text input, with a built-in password
  show/hide toggle.
- `src/components/common/Select.jsx` — dropdown sharing the same tokens.
- `src/components/common/Field.jsx` — label + error/hint wrapper used by both.

### Why not DaisyUI `input` / `select`

Same reason as `Button`: the `corporate` theme restyles those classes, and the
project's `html { font-size: 106.25% }` makes rem-based heights render 46.75px
against the 44px in `DESIGN.md`. Heights are pinned in absolute px.

### Issues found and fixed

- Three different input styles were in use: `border-b-2 border-indigo-500`
  (purple underline), DaisyUI `className="input"`, and the correct login style.
  All now use the shared components.
- `<label htmlFor="">` appeared throughout the forms. It associates with
  nothing, so those labels were not clickable and were not announced with their
  control. `Field` always wires `htmlFor` to the control `id`.
- The login page itself used `h-[2.75rem]`, rendering 46.75px rather than the
  44px its own design spec requires. Now 44px, measured.
- `formScanView.jsx` repeated 15 near-identical OKE/NO `<select>` blocks; it is
  now data-driven. All 17 field `name` attributes were diffed against the
  previous version and are byte-identical, so the API contract is unchanged.
- Detail pages (`bomlist/[id]`, `modeltv/[id]`, `registscan/[id]`) used `<label>`
  for read-only value display. Changed to `<p>`.
- Labels in `formUser` were SHOUTING; changed to sentence case per `DESIGN.md`.
  Its email and password fields now use `type="email"` / `type="password"`,
  which also gives the password field the toggle.

## Affected Areas

- New: `src/components/common/{Input,Select,Field}.jsx`,
  `docs/references/input.md`.
- `src/components/DataTable.jsx` — search box uses `Input`; the items-per-page
  selector keeps its inline label and reuses the exported control tokens.
- `src/app/auth/login/page.jsx` — both fields use `Input`; its local
  `showPassword` state and inline SVG toggle were removed as now redundant.
- Forms: `formUser`, `formLine`, `formPin`, `formUph`, `formModel`,
  `formBomlist`, `formScanView`, `formRegisScan`, `formRecord`, `weightGate`.
- Others: `modal/pin.jsx`, `searching.jsx`, `tools/serial-debug`, and the three
  detail pages above.

## Verification

- `npm run build` — compiles successfully, 30/30 static pages.
- `node --test test/datatable.test.mjs` — 12 tests pass.
- Browser, with mocked API data:
  - `uph`, `line`, `modeltv/create`, `auth/dashboard/create`: every visible
    control measures 44px tall with 5px radius, zero legacy `input`/`select`/
    `border-indigo` classes, and zero controls without a label or `aria-label`.
  - Login: both fields 44px / 5px, labels associated, and the password toggle
    flips the field between `password` and `text`.
  - `tools/serial-debug`: 6 controls, all 44px, no legacy classes.
  - No page errors.
- `ref` forwarding checked explicitly, since `formRecord` passes `snRef` to the
  SN field and `scanprod` calls `snRef.current.focus()` in three places. Loaded
  `/scanprod` with a mocked registration and confirmed the SN input receives
  focus, so React 19's ref-as-prop reaches the underlying `<input>`.
- A `/dashboard` console error seen during testing was traced to the mock
  returning `data: []` for a page that indexes `[0]`; reproduced on stashed
  changes and confirmed it is not a regression from this work.
- `npm run lint` — still fails on the pre-existing `minimatch` export error.
- Not verified against the live API (no login session available), so form
  submissions were not exercised end to end.

## Notes

- Left as-is: `src/components/sidebar.jsx` (unused file, and its
  `border-indigo-500` is a table border, not an input).
- `src/app/datatable-preview/page.jsx` is still present from earlier DataTable
  work; deleting it is blocked by the sandbox and it should be removed before
  committing.
