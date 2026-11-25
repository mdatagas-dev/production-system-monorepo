# Export Offline Scan Template

Date: 2026-11-24

## Summary
- Add a bilingual Download Excel Template action beside Back on the registration scan console, with loading and error feedback.
- Use populated scan fields from matching BOM rows; fall back to registration fields without a BOM and always include required SN. Ignore BOM metadata and unrelated empty component fields.
- Generate a Data Scan sheet using existing system column names, 200 blank text-formatted barcode rows, and a separate Panduan/Instructions sheet with registration/model/order/PO/line identity and an example clearly isolated from input rows.
- Sanitize filenames and load spreadsheet code only when downloading. Reuse the existing workbook download helper without changing existing export calls.
- Export does not submit production data or change import behavior.

## Verification
- `npm test`: 126 passed, including workbook serialization, exact BOM columns, registration fallback, empty data sheets, saved text formats and filename sanitization.
- `npm run dev -- -p 3005` and `npx playwright test e2e/scan-template.spec.js --workers=1`: 2 passed, downloading and reading real workbooks in both languages with no scan submission requests.
- `npm run build`: exit 0 with the existing minimatch ESLint dependency error during linting.
- `npm run lint`: blocked by that existing minimatch default-export error.
- `npx playwright test e2e/scan-template.spec.js e2e/scale-reconnect.spec.js --workers=1` against the production build: 3 passed.
- `git diff --check`: passed.
- Updated the existing page-container assertion to accept the requested Back/template action group.
- Build/browser checks used `/tmp/production-login-check.DovCJk` with mocked API responses; no live production records or device connections were changed.

## Notes
- A registration must load before its template can be generated. Downloading from BOM before registration, and changes to import, are outside this increment.
- Blank cells are serialized with text number formats and no values, so leading zeros are preserved when operators fill them and unused rows are not treated as scan data.

## Follow-up: Match Visible Scan Inputs
- The operator's real registration displayed SN, PCB Indoor and SN Carton, while its BOM omitted SN Carton. Changed template column selection to the registration fields used by the scan form, instead of BOM contents. Hidden/unconfigured fields no longer appear solely because they exist in BOM records.
- Removed Excel header comments that appeared as overlapping note popups. Moved field descriptions into the separate instructions sheet.
- Regression fixtures now deliberately omit SN Carton from the BOM and include an unrelated PCB Outdoor field; downloads must still contain exactly sn, pcb_idu and sn_carton, with no cell comments.
- Verification: `npm test` 126 passed; production build exit 0 with the existing minimatch lint error; `npx playwright test e2e/scan-template.spec.js --workers=1` 2 passed against the isolated production build; `git diff --check` passed.
