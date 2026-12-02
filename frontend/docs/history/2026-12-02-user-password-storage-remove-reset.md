# Store Original User Password and Remove Reset Action

Date: 2026-12-02

## Summary
- Add nullable `users.password` alongside the bcrypt `hash`, as explicitly requested.
- Create and seed operations store both values. Editing a nonblank password updates both; an omitted or blank password preserves both.
- Exclude both credential fields from user list, create, update, and delete responses. Login continues to verify the bcrypt hash.
- Remove the dedicated password reset button, dialog, state, handler, and backend endpoint. Password changes use the existing edit form.

## Affected Areas
- `src/app/master/users/dashboardClient.jsx`
- `../backend/prisma/schema.prisma`, migration `20261202000000_add_user_password`, and admin seed.
- `../backend/src/routes/users.js` and registration/edit/reset tests.
- `e2e/user-reset-password.spec.js`

## Verification
- Backend `npx prisma generate` and `npx prisma validate`: passed.
- Backend `npm test`: 28 passed, 3 skipped, 0 failed.
- Frontend `npm run lint` and `npm run build`: passed.
- Frontend `npx playwright test e2e/user-reset-password.spec.js e2e/user-password-default.spec.js e2e/user-crud.spec.js --workers=1`: 8 passed.
- `node --check backend/src/routes/users.js` and `node --check backend/prisma/seed.js`: passed.
- `git diff --check`: passed.
- Dedicated manual mobile/tablet checks were not run.

## Operational Notes
- Database migration has not been applied. Before running the updated backend, run `npx prisma migrate deploy` from `backend` against the intended database and regenerate the Prisma client for deployment.
- Existing accounts retain a null original password until it is replaced through edit; original passwords cannot be recovered from hashes.
- Original passwords are stored as plain text per the explicit user instruction and are excluded from API responses.
