# QC Scanning Export Access

Date: 2026-11-24

## Summary
- Allow QC to list registrations across users so the relocated Scanning export can replace Data Scan.
- Reject QC writes to registration and scan routes with HTTP 403, including create/edit/delete, scan submission, and weight checks.
- Recognize both current QC roles and legacy user accounts with a QC department. Other roles retain their existing ownership filters and behavior.

## Affected Areas
- `src/routes/rgscan.js`, `src/routes/rdps.js`.
- `test/scanning-export-access.test.js`.
- Companion frontend removes Data Scan, adds export to Scanning, and restricts QC controls and management URLs.

## Verification
- Before the fix, `node --test test/scanning-export-access.test.js` failed because QC list queries remained restricted to their user ID.
- After the fix, the same command passed. It mocks database queries, verifies complete QC listing with filters, confirms export responses, checks seven forbidden write routes for both QC account formats, and verifies PPC retains ownership filtering.
- `npm test`: 24 passed, 2 opt-in disposable-database tests skipped; 0 failures.
- `node --check src/routes/rgscan.js` and `node --check src/routes/rdps.js`: passed.
- `git diff --check`: passed.

## Notes
- Restart the backend alongside the rebuilt frontend. No schema or dependency changes are required.
