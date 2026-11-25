# Demo Import Example Download

Date: 2026-11-24

## Summary
- Added the requested filled DEMO-IDU-001 / IDU example workbook to public/examples so it can be downloaded from the local application.
- The Data Scan sheet contains 198 text-formatted dummy rows: plan 480 minus 282 existing scans. Each active column (sn, pcb_idu, sn_carton) has unique three-character values matching the registration accuracy rule and excluding values contained in existing scans. Barcode values are synthetic, not physical product identifiers.

## Affected Areas
- public/examples/contoh-impor-DEMO-IDU-001-IDU.xlsx

## Verification
- Requested http://localhost:3000/studio/examples/contoh-impor-DEMO-IDU-001-IDU.xlsx using curl: HTTP 200; download verified again after expanding the workbook.
- Compared the downloaded file with the public asset using cmp: identical.
- Read the generated workbook back: exactly 198 rows, unique values per column, configured lengths and accuracy matches preserved, no conflicts with existing registration scans. No scans were submitted.
- Application tests and build were not run because this change only adds a static workbook; no application code changed.
