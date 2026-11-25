# Repair Page

Date: 2026-11-16

## Summary
- Added a repair entry form and searchable list for QC users.
- Added backend endpoints protected by the existing session and a QC department check.

## Affected Areas
- `src/app/repair/page.jsx` and backend `src/routes/repair.js`.

## Verification
- Backend `node --check src/routes/repair.js` passed.
- Backend `npm test` passed: 16 passed, 2 skipped (outside sandbox for local port access).
- Frontend `npm run build` completed and generated `/repair`; its ESLint stage reported an existing minimatch import error.
- Standalone ESLint failed with the same minimatch import error. Manual browser and database integration checks were not run.

## Notes
- The database must already contain the supplied `repair` table. TCL upload is not implemented.
- Follow-up: Repair access also includes the admin and superuser roles, regardless of department. Backend `node --test test/repair-access.test.js` passed.
- Follow-up: Changed the entry form to a dialog using the shared form controls and table patterns. A 404 now explains that the backend needs to be restarted. `npm run build` compiled successfully, with the existing minimatch ESLint error; browser verification was not run.
- Follow-up: Added and applied the backend repair table migration to the configured local database. Prisma schema validation passed and the repair list query succeeded with zero rows. Restarted the local backend; unauthenticated `/repair` returned 401, confirming the route is active. Authenticated browser verification was not run.
- Follow-up: Added row numbers to the Repair table, matching the Line table pattern. `npx eslint src/app/repair/page.jsx` failed due to the existing minimatch import error.
- Follow-up: Added placeholders to the Repair form inputs and date picker. Verified the diff with `git diff --check`; ESLint remains blocked by the existing minimatch import error.
- Follow-up: Added a detail icon and dialog showing the selected repair fields and timestamps. `npm run build` compiled and generated the route; its ESLint stage reported the existing minimatch import error. Browser interaction was not verified.
- Follow-up: Grouped the main repair table by model and batch and moved the individual records into the detail dialog. `node --test test/repair.test.mjs` passed. `npm run build` compiled, with the existing minimatch ESLint error. Grouping remains limited to the 500 newest records returned by the backend; browser verification was not run.
- Follow-up: Enabled the shared DataTable page-size selector and pagination for grouped repairs, with continuous row numbering. `node --test test/repair.test.mjs test/datatable.test.mjs` passed (18 tests). Existing records with no model or batch remain blank; browser verification was not run.
- Corrected the main Repair list to use the paginated model master endpoint. Model detail loads repair records by model through the QC-protected repair endpoint, including an empty state. Backend restarted locally. Browser verification was not run.
- Follow-up: Added a create icon on each model row with a prefilled read-only model. The top Add button loads the model master into a required Select. Repair grouping test passed; browser verification was not run.
- Follow-up: Removed date entry and submit the current Jakarta date automatically. The chosen model is now the form heading; top Add starts with model selection before showing the form. Build compiled successfully with the existing minimatch ESLint error. Browser verification was not run.
- Follow-up: Limited repair form/detail fields to timestamp, model, batch, PO number, SN, board code, item code, defect code and defect reason. SN uses the existing barcode storage field; timestamp uses server-generated created_at. Existing database columns are preserved. Build compiled with the existing minimatch ESLint issue; browser verification was not run.
- Follow-up: Repair requires model, batch, SN, item code, defect code and defect reason. PO number and board code remain optional in form and API.
- Follow-up: Added DataTable filters on the model list (brand, product, unit type) and repair detail (batch, defect code).
- Follow-up: DataTable now keeps its intrinsic column width inside its existing horizontal scroll container, so wide tables scroll instead of compressing every column.
- Follow-up: Capped DataTable cells at 320px by default, with optional per-column `maxWidth`; long plain-text values truncate and expose the full value on hover. Horizontal scrolling remains available.
- Follow-up: Long DataTable cell text now wraps within the 320px default width (or column maxWidth) instead of being truncated; horizontal scroll remains enabled.
