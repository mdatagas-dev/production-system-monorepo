# Restore Department-Scoped Superuser Access and Complete Backend Permissions

Date: 2026-12-02

## Summary
- Compared the original frontend menu policy and original backend role/session rules in the reference repositories.
- Remove the superuser menu bypass. Department menus apply to both account roles; UPH remains the extra role-based permission for superusers.
- Add a centralized backend API permission matrix, enforced by session middleware before reaching route handlers, for User, Model, Line, Bomlist, UPH, PIN, Scanning, history/export, metadata, dashboard, and Repair.
- Reserve User management/stored passwords and PIN management for IT, engineering master writes/uploads for ENG, and Scanning/scan operations for IT/PPC. Unknown account roles fail closed.
- Preserve necessary read-only dependencies: IT/PPC master options for scanning, all superusers' Model/Line options for UPH, non-QC dashboard reads, and PPC PIN comparison. These exceptions do not grant management-page or write access.
- Permit non-IT profile refresh only for the signed-in user's exact ID, including a database-level ID filter. Other account lists/passwords remain denied.
- Preserve regular User/QC rework-only access. Superuser/QC follows QC department menus plus UPH and may access Repair; its Scanning list/history/actions remain limited to rework read/export, without production data or scan writes.
- Add frontend direct-page access guards and apply department-specific labels/permissions in both sidebar implementations.
- Update permission documentation, exhaustive backend authorization tests, browser role/department fixtures, and menu/direct-navigation tests.

## Verification
- Backend `npm test`: 32 passed, 3 skipped, 0 failed at the full-suite run.
- Backend `npm run check`: passed, including Prisma schema validation.
- After adding profile-query isolation coverage and the UPH supporting-read exception, `node --test backend/test/department-api-access.test.js`: 2 passed. Covers both roles across ENG, IT, PPC, QC, and an unrelated department, allowed/denied methods, direct APIs, profile isolation, and missing/unknown sessions.
- Frontend `npm test`: 128 passed.
- Frontend `npm run lint`: passed.
- Isolated frontend `npm run build`: passed. Used a temporary frontend copy with symlinked dependencies and standalone output disabled only in that temporary config to avoid the shared development build directory and symlink tracing issues. Repository build configuration was unchanged.
- Isolated browser run over menu, Scanning export, and user CRUD/password/profile specs: 38 passed; 1 test fixture failed because a navigation init script replaced an attempted identity switch.
- Corrected that fixture by testing ENG in a separate browser test. `npx playwright test e2e/sidebar-menu-order.spec.js --workers=1`: 18 passed, including both languages, all role/department combinations, and direct navigation restrictions. The other 22 checks passed in the broader run.
- `git diff --check`: passed.
- Live database changes and migrations were not performed; no new database schema migration is required. API tests use mocked sessions and Prisma queries.

## Notes
- Deploy frontend and backend together so department menu rules and API restrictions agree.
- Existing anonymous TV reads remain public; authenticated requests apply the permission matrix.
- This supersedes earlier notes that superusers bypass department restrictions or that every superuser may access Repair/stored passwords.
