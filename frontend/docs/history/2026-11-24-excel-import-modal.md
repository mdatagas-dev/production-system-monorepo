# Excel Import Modal on Scan Console

Date: 2026-11-24

## Summary
- Replace the scan console's Upload navigation with an Import Excel modal, positioned next to Excel Template and Back.
- Rename template and import actions with Indonesian/English labels, and translate importer instructions, validation messages, progress, status labels and controls.
- Extract the existing uploader into `components/scanning/ProductionImport.jsx`, shared by the scan modal and the legacy standalone page. Load modal code on demand.
- Pass the active page registration into the modal instead of relying on a potentially stale session ID. Remount importer state for each opening and refresh scan data on close.
- Block close/Escape/backdrop while imports run. Stop waits for the current request to finish; starting/resuming skips already successful rows.
- Handle unreadable spreadsheets and clear old preview state when replacing a file. Preserve existing field mapping and backend validation.

## Verification
- `npm test`: 126 passed.
- `npm run dev -- -p 3005` and browser checks for import modal and template: 4 passed in ID/EN.
- `npm run build`: exit 0, with the existing minimatch ESLint dependency error during linting.
- `npm run lint`: blocked by the same existing minimatch default-export error.
- `npx playwright test e2e/import-modal.spec.js e2e/scan-template.spec.js e2e/upload-production.spec.js e2e/scale-reconnect.spec.js --workers=1` against the production build: 7 passed. Verifies modal import without navigation, correct current registration despite a stale session ID, workbook preview, leading-zero barcode data, clean reopening, both languages, legacy standalone behavior, template downloads and scale reconnect.
- `git diff --check`: passed.
- Checks used `/tmp/production-login-check.DovCJk` with mocked APIs and serial devices; no live scan records or device connections were changed.

## Notes
- Updated existing upload/live integration test button expectations to the new label. Live CRUD tests were not run because they mutate local database records.
- This change keeps the existing backend import/validation contract; it does not add a validation bypass for offline records.

## Follow-up: Import Modal Styling
- Reduce the modal from max-w-6xl to max-w-2xl, retain mobile side margins, and limit its height to 85vh with internal scrolling.
- Match existing shared Button controls, outlined file input, surface/text tokens, status badges, feedback borders, typography, and brand-colored progress bar. Add a header divider and consistent padding.
- Verification: 126 unit tests passed; production build exited 0 with the existing minimatch lint-stage error; 4 import/template browser tests passed. Import tests now check compact width on desktop and a 390px mobile viewport, in both languages.
- Captured and reviewed `/tmp/import-modal-style.png` against the isolated production build. `git diff --check` passed. No import data contract or backend settings changed.

## Follow-up: Match Existing Modal Close Action
- Compared the import dialog with the Model detail and shared confirmation dialogs: their outlined Close button includes an X icon and sits in a bottom-right modal-action footer.
- Move the import Close button from the header to that footer, reuse the X icon and common.close translation, and retain the busy-state protection.
- Verification: 126 unit tests passed; build exited 0 with the existing minimatch lint-stage error; both ID/EN import modal browser tests passed; `git diff --check` passed.
- Corrected the footer action label to common.cancel (Batal / Cancel) per user preference; updated the bilingual import test selector. Verified the label and diff hygiene.

## Preview layout adjustment
- Widened the import dialog to max-w-5xl and kept its header and cancel action outside the scrolling area.
- Limited the preview region to 45vh with independent horizontal and vertical scrolling; removed the status filter while preserving status badges.
- Extended the ID/mobile and EN/desktop browser checks with 198 preview rows: preview scrolls, modal does not overflow, cancel stays visible, and no filter dropdown is rendered.
- Verification: npx playwright test e2e/import-modal.spec.js --workers=1 in the isolated development copy: 2 passed. No full build rerun for this layout-only update.
