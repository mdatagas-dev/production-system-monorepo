# Scan Template Headers in Column A

Date: 2026-12-21

## Summary
- The Excel Template download lists the active registration fields vertically in column A with text-formatted input cells in column B. One block represents one scan. Repeat the block downward with one blank row between blocks, matching the supplied screenshot.
- Fetch current registration progress when downloading: plan 100 and 86 completed scans produces 14 blocks. For three active fields these occupy rows 1–3, 5–7, through 53–55. Instructions include the plan, completed scans, and remaining quantity.
- Completed or exceeded plans show a localized message without downloading a file. Invalid counts and quantities beyond Excel's row capacity for the configured block size are rejected before building the workbook.
- Updated Indonesian and English instructions and examples to match the layout.
- Excel import reads repeated blocks as separate records, skips empty blocks, and preserves incomplete records for validation and leading zeros. Existing templates with headers in the first row and a single set of side headers remain readable.
- Scan downloads open with B1 selected and enable passwordless sheet protection with only barcode inputs unlocked and selectable. This configures native Excel navigation to skip header and separator cells. Instructions describe Down/Enter/Tab navigation and the scanner's required Enter/Tab suffix.
- The existing spreadsheet writer omits cell protection styles. A scan-specific serializer uses the ZIP utility bundled with the installed package to add unlocked input styles and the initial selection. It is loaded only when downloading; other workbook exports retain their existing serializer.

## Affected Areas
- `src/lib/scanTemplate.mjs`: template generation and orientation-aware reading.
- `src/lib/serializeScanTemplate.mjs`: preserve styles and data while saving input-cell protection and the starting selection.
- `src/components/exportExcel.jsx`: accept optional serialized workbook bytes for the scan template download.
- `src/app/manage/scannings/scan/[id]/page.jsx`: refresh progress at download time and show template error messages.
- `src/components/scanning/ProductionImport.jsx`: use the shared reader before existing field mapping and validation.
- `test/scan-template.test.mjs`, `e2e/scan-template.spec.js`, and `e2e/import-modal.spec.js`: saved formats, blank scans, partial scans, old layouts, and downloaded-template import previews.

## Verification
- `node --test test/scan-template.test.mjs`: 9 passed, including saved input protection and initial selection, remaining quantities of 14, 1, and 100, single-field and eight-field block layouts, blank and partial blocks, saved text formats, invalid inputs, and completed plans.
- `npm test`: 150 passed in an isolated temporary frontend copy.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3999 npm run lint`: passed. An initial run without the required configuration variable stopped before linting; the configured rerun passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3999 npm run build`: passed in the isolated copy.
- `npx playwright test e2e/scan-template.spec.js e2e/import-modal.spec.js --config=playwright.side.config.mjs --workers=2`: 8 passed against the isolated production build on port 3017, including refreshed counts at download time, all 14 repeated header blocks and separators, import previews of the first and last filled blocks as two separate records, and no downloads for completed/exceeded plans in both languages. The temporary config only selected that server and disabled automatic server startup. APIs were mocked.
- `git diff --check`: passed.
- A separate development server was not started; browser verification used the production build. No deployment or production data changes.
- Physical scanner behavior and native Excel key movement were not verified. An attempted native test was stopped when Excel reported user activity. Saved protection, unlocked cells, selection, and browser download/import behavior were checked separately.
