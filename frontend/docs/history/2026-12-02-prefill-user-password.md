# Prefill the Stored Password When Editing Users

Date: 2026-12-02

## Summary
- Fetch the selected user's stored original password when opening Edit and use it as the password field's initial value.
- Keep the shared masked input and visibility toggle. Legacy null passwords render empty; blank submissions continue to preserve existing credentials.
- Add `GET /users/password/:id` for Admin/IT account managers, including legacy superuser mapping. Return only the password, exclude deleted accounts, and set `Cache-Control: no-store`.
- Keep credentials excluded from bulk list and mutation responses. This targeted endpoint is the exception to the previous history entry's API exclusion statement.
- Show a translated error without opening the edit dialog when password loading fails. Discard edit data when the dialog closes.

## Affected Areas
- `src/components/form/formUser.jsx`
- `src/app/master/users/dashboardClient.jsx`
- `../backend/src/routes/users.js`
- User CRUD/password browser tests and `../backend/test/user-password-read.test.js`.

## Verification
- `node --test backend/test/user-password-read.test.js backend/test/user-fullname.test.js`: 3 passed.
- Frontend `npm run lint` and `npm run build`: passed.
- Frontend `npx playwright test e2e/user-password-default.spec.js e2e/user-crud.spec.js e2e/user-reset-password.spec.js --workers=1`: 10 passed, covering prefill, visibility toggle, replacement submissions, legacy null values, failed loads, and CRUD regressions.
- `git diff --check`: passed.
- No live database migration or dedicated manual mobile/tablet checks were run. The preceding password column migration remains a deployment prerequisite.
