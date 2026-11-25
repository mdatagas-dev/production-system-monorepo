# Move Scanning Form Unit Type into the Model Select

Date: 2026-11-20

## Summary
- The Scanning registration create/edit form (`FormRegist` in
  `src/components/form/formRegisScan.jsx`) had a free-text "Model"
  autocomplete plus a separate "Unit type" `<Select>`. Choosing a model did
  not carry its unit type, so the user had to pick the unit type again, and
  the two fields could disagree.
- Replaced both with a single searchable "Model" `Select` that mirrors
  `formBomlist`: each option is one master-model row (`/model`), rendering
  the model name next to a colored `unit_type` badge (`badgeClass`) when the
  row has one, so the unit type is chosen together with the model.
- State now derives from the selected row: `selectedModelId` (row id) ->
  `valModel` / `valUnitType`. The old `handleChange` autocomplete,
  `uniqueModels`, `unitOptions`, `filteredModels`, and the `/meta/categories`
  auto-set effect (`useCategories`/`unitTypesFor`) were removed.
- The submitted values ride in hidden inputs: `model` always, `unit_type`
  only when the selected row has one — reproducing the previous payload
  shape (a model without unit split never sent a `unit_type` key).
- Edit mode: once master models load, the effect selects the row matching
  the stored `model` + `unit_type` (falling back to the first row of that
  model), like `formBomlist` does.
- `pcbFieldVisibility({ valModel, valUnitType })` was simplified: with a
  row-based select the value always comes from a master row, so the
  free-text guard (`modals`/`unitOptions` matching) is no longer needed.
  Rules unchanged: no model -> all three PCB fields; row without unit type
  -> only PCB WM; `IDU` -> only PCB IDU; `ODU`/`CASSETTE`/`PORTABLE` -> only
  PCB ODU; unrecognized unit type -> all three.
- Added a submit guard (same pattern as `formBomlist`): selecting no model
  blocks the submit and shows "Model wajib dipilih" via `AlertError`;
  native `required` on the `Select` also blocks it in practice.
- Updated unit tests (`test/pcb-field-visibility.test.mjs`, 7 cases) to the
  new signature, and e2e specs `e2e/registscan-crud.spec.js` +
  `e2e/live-crud.spec.js` to pick the model from the combobox instead of
  filling the free-text input / selecting a separate unit type (written,
  not executed per task scope).

## Affected Areas
- `src/components/form/formRegisScan.jsx` — row-based Model select,
  removed unit type input, derived state, simplified `pcbFieldVisibility`,
  submit guard.
- `test/pcb-field-visibility.test.mjs` — updated helper signature.
- `e2e/registscan-crud.spec.js`, `e2e/live-crud.spec.js` — model chosen via
  combobox; assertions on hidden `model`/`unit_type` inputs.

## Verification
- `npm test` — 120 tests pass, 0 fail.
- `npm run build` — compiled successfully.
- Browser check against the production server (`npx next start -p 3005`,
  mocked API): before choosing, all three PCB inputs visible and no
  `select[name="unit_type"]` exists; option `AN05CDG IDU` -> only `pcb_idu`
  (hidden `model=AN05CDG`, `unit_type=IDU`); `AN05CDG ODU` -> only
  `pcb_odu`; `WM-10` -> only `pcb_wm` with no `unit_type` key rendered;
  edit form auto-selects `AN05CDG IDU` and keeps `pcb_idu=IDU01`; submitting
  without a model is blocked by native validation ("Please select an item
  in the list") keeping the create URL. Screenshots confirmed the badge in
  the trigger and the filtered PCB layout.
- Captured POST payloads: `IDU` case sends `unit_type:"IDU"` and only
  `pcb_idu`; `WM` case omits `unit_type` entirely and sends only `pcb_wm`.
- Playwright e2e: skipped per task request ("skip e2e playwright"); specs
  updated but not executed.

## Notes
- Frontend only; no API change. `npm run lint` still fails on the
  pre-existing `minimatch` export error (not fixed here).
- `e2e/model-crud.spec.js` still uses `select[name="unit_type"]` — that is
  the master Model form, which was intentionally not changed.
