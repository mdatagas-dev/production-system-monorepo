# Collect Scan Validation Errors

Date: 2026-12-23

## Summary
- Validate every configured barcode before showing NG feedback. The production scan page combines barcode, BOM, and carton mismatch failures in one dialog, with one message per invalid field.
- Keep scanned inputs available for correction and reject invalid submissions before requesting a weight measurement or saving data.
- Replace native first-field validation on the production scan form with the collected validation. History edit forms retain native validation.
- Backend barcode validation also collects failures across fields, including when validating scan edits. Existing HTTP statuses and the string `error` response remain compatible; multiple messages use newline separators.
- Simplify barcode mismatch messages to operator-facing labels such as `SN salah`, `Motor salah`, and `PCB ODU salah`, removing accuracy percentages from frontend/backend feedback. The validation threshold is unchanged.

## Affected Areas
- `src/lib/scanValidation.mjs` and `src/app/manage/scannings/scan/[id]/page.jsx`: collect local scan failures.
- `src/components/alert/scanFeedback.jsx`: render multiple messages as an accessible list in the existing dialog.
- `src/components/form/formRecord.jsx`: allow the production handler to validate all fields together.
- `../backend/lib/scan-validation.js` and `../backend/src/routes/rdps.js`: extract and aggregate backend barcode validation.
- `../backend/API.md`: document multi-message validation responses.
- Frontend/backend validation unit tests and `e2e/scanprod.spec.js`: cover multiple failures, valid scans, missing/short inputs, rework normalization, duplicate-message prevention, and retained inputs/focus.

## Verification
- Frontend `node --test test/scan-validation.test.mjs`: 6 passed.
- Backend `node --test test/scan-validation.test.js`: 3 passed.
- Backend `node --test test/baseline.test.js test/scan-validation.test.js`: 13 passed before the final change to report only one SN character failure per field; the 3 focused tests passed again afterward.
- Backend `node --check src/routes/rdps.js`: passed.
- Frontend `npm run lint`: passed.
- Frontend `npm run build`: initially passed in the workspace. The first browser run encountered shared `.next` output conflicts with an already running development server (4 failures), so subsequent verification used a temporary frontend copy and shared installed dependencies.
- The temporary copy's initial standalone build failed while tracing symlinked dependencies outside the copy. Disabling standalone packaging only in that temporary copy allowed `npm run build` to pass, including the final validation changes. The repository build configuration was not changed.
- In the isolated copy, `npx playwright test e2e/scanprod.spec.js --workers=1`: 6 passed, including simultaneous motor/PCB failures at 390px, 768px, and 1280px widths, retained inputs, and focus restoration.
- `git diff --check` and `git diff --cached --check`: passed.
- No additional development server was started; browser checks used the isolated production build and mocked scan APIs. Database-backed production/rework integration tests were not run.
- After simplifying mismatch wording, reran the frontend validation tests (6 passed), backend validation tests (3 passed), and frontend lint (passed). Updated browser expectations to the simplified messages; build/browser checks were not repeated for this text-only follow-up.

## Notes
- Duplicate, previous-station, and weight validation retain their existing behavior. No dependencies or migrations were added.
