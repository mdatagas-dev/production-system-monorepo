# Live Old/New Access Comparison

Date: 2026-12-02

## Result

All eight role/department combinations match the old application's business menu permissions after fixes, except the explicitly requested QC override: both User/QC and Superuser/QC have only Rework read/export access.

| Department | User | Superuser |
| --- | --- | --- |
| ENG | Dashboard, Model, Line, Bomlist: matches old | Same department modules plus UPH: matches old |
| IT | Dashboard, User/Account, Record Scan, Auth Production, Data Scan: matches old | Same department modules plus UPH: matches old |
| PPC | Dashboard and Scanning: matches old | Same department modules plus UPH: matches old |
| QC | Rework only: requested exception | Rework only, including no UPH/Repair/Dashboard: requested exception |

Names/translations and menu order differ between versions. Account maps to User/Pengguna; Record Scan and Scanning map to Pemindaian; Data Scan maps to Data Pindai. Release Logs remains a new informational page for non-QC accounts, with no old equivalent. It is not counted as an old business-module permission.

## How the Applications Were Tested

- Started actual original frontend/backend code from `production-system/fe-production-v2-ori` and `be-production-v2-ori`, and the updated monorepo application, on separate local ports.
- Frontend code ran in temporary copies to avoid sharing the user's development build directory. Backend processes loaded the real source code.
- Used two disposable local PostgreSQL databases with version-appropriate schemas and the same controlled fixtures: eight accounts, production/rework registrations for each account, scan records, and master options. No production/remote database was contacted; no user data was copied.
- Used an isolated local Redis instance for real server sessions.
- Logged in through the real username/password forms for both roles across ENG, IT, PPC, and QC: 16 successful logins in the final comparison.
- Read visible navigation, opened all 65 visible menu destinations across the 16 sessions, inspected registration actions, captured screenshots, and sent authenticated read requests using the real browser session cookies.
- The final live comparison used no localStorage role injection, intercepted requests, mocked API, or stubbed responses. After the user requested browserless operation, all remaining checks ran headless and the visible test tabs were closed.
- Real Excel downloads were checked separately: User/IT and Superuser/IT on old and new applications each exported another owner's production record. Both applications exposed all eight seeded production groups and each selected workbook contained the expected one-row fixture.

## Differences Found and Fixed

1. IT had lost the old cross-owner Data Scan page after it was merged into Scanning. Restored a dedicated read/export-only `/manage/datascans` page and IT navigation item using the existing grouped production APIs. Regular IT registration ownership scope remains unchanged.
2. PPC had gained a new export button not available in the old Scanning page. Removed export actions from normal Scanning and restricted grouped production Data Scan/export endpoints to IT. QC keeps rework export only.
3. Superuser/QC still received additional menus and conflicting dashboard access. Applied the QC-only-Rework exception to both account roles, including login redirects, direct-page guards, API permissions, and UPH/Repair denial.

The old backend allows several direct authenticated API calls even when their menus are hidden. Those bypasses are intentionally not reproduced: the new API enforces the department restrictions requested earlier. Therefore this result establishes business access parity with that hardening, not identical raw HTTP responses from every old endpoint.

## Evidence

Final live evidence is retained outside the repository in:
`/var/folders/j0/vl0t9xfd0155ftv9000jscpw0000gn/T/gas-live-compare-v66zHl/`

- `comparison-summary.json`: assertions for all eight combinations.
- `live-comparison.json`: actual login status, visible menu links, opened pages, authenticated API status/counts, and row controls.
- `live-download-checks.json`: four real cross-owner workbook checks.
- `old-user-IT-data-scan.png`, `new-user-IT-data-scan.png`: old/new Data Scan screenshots.
- `new-superuser-QC-menu.png`: superuser QC restricted to Rework.
- `new-user-ppc-scan.png`: PPC registration controls without export.

## Additional Verification

- Backend `npm test`: 33 passed, 3 skipped, 0 failed.
- Backend `npm run check`: passed, including Prisma schema validation.
- Frontend `npm test`: 128 passed.
- Frontend `npm run lint`: passed.
- Frontend production build: passed in a separate temporary build directory. Standalone output was disabled only in that temporary config to avoid dependency-symlink tracing; repository build configuration was preserved except removal of the obsolete Data Scan redirect.
- Supplemental headless regression tests on Scanning export and role/department menus: 28 passed initially; 3 assertions expected English labels under the Indonesian locale. After correcting those assertions, all 3 targeted checks passed. These supplemental tests use controlled response fixtures and are distinct from the real-login comparison above.
- `git diff --check`: passed.

## Operational Notes

No new schema migration is required. The user's main local application processes were not stopped or restarted. Restart the main backend process before expecting these latest API rules in an already-running server; it runs plain `node src/index.js`, without automatic reload. The isolated QA servers were stopped and their two disposable databases removed after verification; screenshots, JSON results, and workbooks were retained.
