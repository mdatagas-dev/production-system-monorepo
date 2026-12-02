# Separate User Role and Department

Date: 2026-12-02

## Summary
- Compared the original backend user schema/routes and its companion user form. Both `roleuser` and `departement` already exist in the current Prisma schema, so no additional column is needed.
- Restore separate account roles (`superuser`, `user`) and required department text in create/edit forms and API writes. Show independent role and department columns and profile labels.
- Keep login/session role and department separate. Preserve existing permission checks through a derived access value and retain compatibility with legacy sessions.
- Add migration `20261202010000_separate_user_role_department` to move department-valued roles into the department column and normalize admin aliases. Legacy effective roles take precedence over conflicting old department values to preserve access. Password data remains unchanged.
- Update the legacy importer, mapping documentation, user contract reference, and affected tests.

## Verification
- Backend `npm test`: 30 passed, 3 skipped. Includes login/session separation and existing authorization tests.
- After adding validation/edit assertions, `node --test backend/test/user-fullname.test.js frontend/test/user-roles.test.mjs`: 4 passed.
- Backend `npm run check`: passed, including Prisma schema validation.
- Frontend `npm test`: 128 passed.
- Frontend `npm run lint` and `npm run build`: passed.
- Frontend `npx playwright test e2e/user-crud.spec.js e2e/user-password-default.spec.js e2e/user-reset-password.spec.js e2e/user-identity.spec.js e2e/user-header-name.spec.js --workers=1`: 12 passed.
- After extending independent role/department edit assertions, frontend `npx playwright test e2e/user-password-default.spec.js --workers=1`: 4 passed.
- `git diff --check`: passed.
- Live CRUD fixture updated but not executed. Live database migration and dedicated manual mobile/tablet checks were not run.

## Operational Notes
- Deploy frontend/backend together: old create/update clients using department names as roles need updating.
- From `backend`, run `npx prisma migrate deploy` against the intended database before rollout. The migration has not been applied in this session.
- Schema source: `/Users/yogapangestu/Developer/gas/production-system/be-production-v2-ori/prisma/schema.prisma`, user routes, and the companion original frontend form. Reference repositories were only read.
