# Replace Weight Check Input with Weight Card

Date: 2026-11-19

## Summary
- Replaced the disabled `Weight Check` `<Input>` in `WeightGate` with a new card: a large live-weight readout plus limit chips, so the operator can read the value from a distance instead of a greyed-out field.
- The card shows four chips: `Minimum`, `Maksimum`, `Toleransi`, and `Berat saat ini`. The first three come from `weight_spec.min` / `weight_spec.max`; `Toleransi` is derived as `(max - min) / 2` because the backend does not send a tolerance field. `Berat saat ini` shows the live scale reading (`—` while disconnected) and is tinted with `primary-soft` to distinguish it from the limit chips.
- Labels are bilingual (`id` / `en`) through the existing `useLanguage` hook. The card is `col-span-full` so it occupies its own row inside the scan form grid.
- The card now explains a connected-but-silent scale: status `reading` only means the serial port opened (`use-serial-scale.js` sets it when `session.start()` resolves), not that a valid frame arrived. When the port is open with no reading, the readout says "Menunggu data timbangan" plus a hint; `frameError` / `error` (e.g. "Unknown or malformed scale frame") render as a `role="alert"` line in `danger-ink` instead of being visible only on `tools/serial-debug`.

## Affected Areas
- `src/components/form/weightGate.jsx` — removed `Input`/`useId`, added the limit card; `gateRef.measurement()` logic unchanged. Later: added `serialIssue` (`frameError || error`) alert and a distinct "connected, waiting for data" placeholder.
- `test/weight-gate.test.mjs` — first test renamed and now asserts no `<input>`, the large readout, the four chips, and the `—` placeholder; added a test for the open-port-without-frame hint and the parse-error alert.

## Verification
- `npm test` — 113 passed, 0 failed.
- `npm run build` — succeeded.
- Visual check against `npx next start -p 3005` with a mocked `/rdps/scan` response (`weight_spec: { min: 9.5, max: 10.5 }`): card renders with the large readout and all four chips; screenshot reviewed.
- `npm run lint` — not usable: pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request.

## Notes
- Tolerance is a frontend derivation, not backend data; if the backend later ships a real tolerance field, prefer it over the calculation.
- `weight_spec` is still `null` for models with `use_scale` disabled, so the card only appears when the registration requires weighing.
