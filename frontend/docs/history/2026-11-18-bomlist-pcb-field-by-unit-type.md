# Hide Irrelevant PCB Fields in BOM List Form by Model Unit Type

Date: 2026-11-18

## Summary
- The BOM list create/edit form (`FormBomlistPage`) always showed PCB IDU,
  PCB ODU/Portable, and PCB WM regardless of the selected model, even though
  a unit only ever needs one of them (an IDU unit has no ODU/WM PCB, an
  ODU/Portable/Cassette unit has no IDU/WM PCB, and a Washing Machine model
  has no IDU/ODU PCB at all).
- The free-text "Model" input (with a `<datalist>`) was replaced with a
  `Select`. Each option is one master-model row (`/model`), rendering the
  model name next to a colored `unit_type` badge (`badgeClass`, same as the
  Model and Regist Scan tables) when the model has a unit type, or just the
  model name for a model without one (Washing Machine). This both fixes the
  free-text entry (previously any string matching the datalist's visual
  suggestion could be submitted) and lets the form read the chosen row's
  `unit_type` directly, instead of needing a separate "Unit Type" selector.
- `src/components/common/Select.jsx` (shared by many forms) previously
  flattened every `<option>`'s children to plain text before rendering its
  custom popup, so an option couldn't carry a badge. It now also keeps the
  original `children` (as `content`) and renders that in the trigger and
  listbox, while the flattened text (`label`) still backs the hidden native
  `<select>`, search matching, and the ARIA label fallback — existing
  plain-text callers are unaffected.
- The actual `model` value POSTed/PUT stays a plain string (the `bomlist`
  table doesn't have a `unit_type` column and doesn't store a model-row id),
  carried via a hidden `<input name="model">` synced to the selected row.
- PCB inputs irrelevant to the selected row's unit type are removed from the
  DOM entirely (not just hidden), so they never end up in `FormData` and
  can't overwrite unrelated data on save.
- In edit mode, the form waits for `/model` to load, then matches the saved
  `model` name to its master row(s); if that base model has several unit
  types, it infers which one from whichever PCB field already has a value
  (`pcb_idu` -> IDU row, `pcb_odu` -> the ODU-like row).

- The Model `Select` is also `searchable`: typing filters the option list by
  the flattened option text, which includes both the model name and the
  unit-type badge text (e.g. typing "ODU" narrows to that unit type across
  models), reusing `Select`'s existing `searchable`/`filterSelectOptions`
  support rather than adding new filtering logic.

## Affected Areas
- `src/components/common/Select.jsx` — options now carry their original
  rich children (`content`) alongside the flattened text (`label`); the
  trigger and listbox render `content`, the hidden native `<select>` still
  renders `label`.
- `src/components/form/formBomlist.jsx` — replaced the `Input` + `datalist`
  model field with a searchable `Select` keyed by master-model row id, each
  option showing the model name plus a `badgeClass`-styled unit-type badge;
  derived `valModel`/`valUnitType`/`isWashingMachineModel` from the selected
  row, and filtered `visibleFields` driving which PCB input renders.
- `e2e/bomlist-crud.spec.js` — updated the "creates"/"edits" tests for the
  new `Select`-based model field (option names now read as `"<model>
  <unit_type>"`, since Playwright's accessible name flattens the badge's
  text), added a new describe block ("Bomlist PCB field visibility by model
  unit type") covering a dual-unit model (IDU vs ODU option toggling PCB
  fields) and a Washing Machine model (no unit type, only PCB WM shown), and
  a search test confirming typing a unit type (e.g. "ODU") filters the
  option list to matching rows only.

## Verification
- `npm test` — 112/112 pass.
- `npm run build` — compiles successfully (after moving aside a `.next`
  directory that had been corrupted by a stray `next dev` process writing
  into the same build output used by `next start`; unrelated to this
  change).
- `npx playwright test e2e/bomlist-crud.spec.js` was run repeatedly during
  development and passed 6/8–7/9 across runs (the 2 pre-existing failures,
  "creates a new BOM list record" and "edits an existing BOM list record",
  assert English button/title text against the Indonesian UI and reproduce
  identically on the prior commit, unrelated to this change). The new
  search test ("filters the Model options by typing...") was confirmed
  passing on a clean, isolated `next start` server. A `next dev` process
  outside this session's control kept running on port 3005 throughout the
  session (and, sharing the same `.next` build directory, intermittently
  served unhashed/stale chunk filenames even to a `next start` server on a
  different port), making full-suite e2e runs during this session unstable
  through no fault of this change. Per the user's direction, `npm run
  build` and `npm test` are treated as the authoritative verification here,
  with the isolated search-test pass as supporting evidence.
- `npm run lint` not re-verified beyond the pre-existing `minimatch` export
  failure noted in earlier history entries.
