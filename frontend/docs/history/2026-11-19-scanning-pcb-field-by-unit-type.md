# Hide Irrelevant PCB Fields in Scanning Form by Unit Type

Date: 2026-11-19

## Summary
- The Scanning registration create/edit form (`FormRegist` in
  `src/components/form/formRegisScan.jsx`) always showed PCB IDU, PCB
  ODU/Portable, and PCB WM regardless of the selected model and unit type,
  even though a unit only ever needs one of them. This mirrors the fix
  already applied to the BOM list form (see
  `docs/history/2026-11-18-bomlist-pcb-field-by-unit-type.md`).
- Added the shared `ODU_LIKE_UNITS` rule (`ODU`, `CASSETTE`, `PORTABLE`)
  and an exported pure helper `pcbFieldVisibility({ valModel, modals,
  unitOptions, valUnitType })` that returns which of the three PCB fields
  should render:
  - unit type `IDU` -> only `pcb_idu`;
  - unit type `ODU`/`CASSETTE`/`PORTABLE` -> only `pcb_odu`;
  - model with no unit split (e.g. Washing Machine) -> only `pcb_wm`;
  - before a model is chosen, while master models are still loading, or
    when a free-text model matches no master row -> all three fields stay
    visible so nothing is hidden by mistake (the Scanning form's model
    input is free-text autocomplete, unlike the BOM list `Select`, so the
    "no unit split" rule only applies when the typed model matches at
    least one master row).
- The field array is filtered with `.filter()` before `.map()`, so hidden
  fields are never rendered and never enter the `FormData` payload, the
  same rationale as the BOM list form. Create and edit pages both consume
  this form component, so one change covers both.
- Added `test/pcb-field-visibility.test.mjs` (8 cases) covering IDU,
  each ODU-like unit, Washing Machine, no model yet, unknown free-text
  model, and model with unit types but no unit picked yet.
- Updated `e2e/registscan-crud.spec.js` with a "Regist scan PCB field
  visibility by model unit type" describe block mirroring
  `e2e/bomlist-crud.spec.js` (specs written but not executed, per task
  scope).

## Affected Areas
- `src/components/form/formRegisScan.jsx` — `ODU_LIKE_UNITS`,
  `pcbFieldVisibility` helper, visibility flags, `.filter()` on the field
  array.
- `test/pcb-field-visibility.test.mjs` — new unit test.
- `e2e/registscan-crud.spec.js` — new visibility assertions (not run).

## Verification
- `npm test` — 121 tests pass, 0 fail (baseline 113 + 8 new).
- `npm run build` — compiled successfully.
- Browser check against the production server (`npx next start -p 3005`,
  mocked API): before a model is chosen all three PCB inputs render;
  unit type `IDU` -> only `pcb_idu`; `ODU` -> only `pcb_odu`; model
  `WM-10` (no unit split) -> only `pcb_wm`; unknown free-text model ->
  all three kept; edit form for a stored `IDU` registration -> only
  `pcb_idu`, value `IDU01` preserved. Screenshots confirmed the IDU and
  WM layouts.
- Playwright e2e: skipped per task request ("skip e2e playwright"). The
  specs were updated but not executed.

## Notes
- When a hidden `pcb_*` field is omitted from the update payload, the
  backend keeps its existing stored value (same behavior as the BOM list
  form); no backend change was made.
- Pre-existing environment issue observed while verifying: `npm run lint`
  fails on a `minimatch` export error unrelated to this change, and a
  locally running `next dev` overwrites `.next`, which breaks a
  concurrently running `next start` (chunk 400s) — that is why Playwright
  runs failed for untouched specs too; not caused by this change.
