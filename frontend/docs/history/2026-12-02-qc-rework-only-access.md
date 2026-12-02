# Restrict QC to Rework Data

Date: 2026-12-02

## Summary
- Restrict QC sessions to reading the registration list and rework history. Deny other authenticated API modules, writes, and production export endpoints.
- Always apply a rework constraint to QC registration list/count SQL, including when request filters attempt to select Production. Permit cross-owner rework exports as before.
- Check the selected active registration before returning history; QC cannot request production history through a rework export header.
- Restrict Repair to administrators. Superusers retain full access regardless of their department; other non-QC behavior remains intact.
- Give QC only the Rework navigation item and send login/direct navigation to the rework list. Skip QC master/profile API requests.
- Force the rework list/filter for QC, remove management actions, and avoid shared initial registration cache data from earlier sessions. Keep read/export-only behavior.
- Anonymous TV display reads remain public. Requests with a session cookie use authentication, including the QC restriction.
- Update the user permission reference and regression tests.

## Verification
- Backend `npm test`: 31 passed, 3 skipped, 0 failed.
- Backend `npm run check`: passed, including Prisma validation.
- Frontend `npm test`: 129 passed. Updated an existing static title assertion for the role-dependent Rework/Scanning title.
- Frontend `npm run lint` and `npm run build`: passed.
- `npx playwright test e2e/scanning-export.spec.js e2e/sidebar-menu-order.spec.js --workers=1`: 12 passed in an isolated temporary frontend copy on port 3017. Covers legacy/current QC roles, production-filter tampering, production row exclusion, direct URL restrictions, rework exports, mobile keyboard use, and administrator menu/export regressions.
- Working-tree browser server startup was blocked by missing `.next/server/vendor-chunks/next.js`. Browser validation used a temporary copy with shared dependencies, separate build files, and standalone output disabled only in the temporary config to avoid symlink tracing permissions. Repository build configuration was unchanged.
- `git diff --check`: passed.
- Live database permission tests were not run; API tests mock Redis sessions and Prisma data. No schema migration is required for this change.
