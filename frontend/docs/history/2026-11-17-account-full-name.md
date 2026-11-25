# Account Full Name

Date: 2026-11-17

## Summary
- Replace email with required full name in account forms and the account table.
- Keep a separate Username column beside Full name in the account table, as requested.
- Display full name in the header/avatar and legacy sidebar. Username remains available in account forms for login credentials.
- Accounts without a full name display `Pengguna` until edited. No guessed names or username backfill.

## Affected Areas
- Account form/table, Header and both sidebars.
- Companion backend: users API, login session, Prisma schema and additive migration.

## Verification
- `npx playwright test e2e/account-identity.spec.js`: passed; verifies separate full-name/username columns in the same row and absence of Email. Initial run lacked a production build; rerun after `npm run build` passed.
- `npm run build`: exit 0; existing minimatch ESLint export error remains.
- `npx playwright test e2e/account-password-default.spec.js`: passed, including full-name input and absence of email input.
- `node --test test/user-fullname.test.js` in backend: passed with mocked persistence.
- Backend `npx prisma generate`: passed.
- On user request, `npx prisma migrate deploy` applied `20261117090000_user_fullname` to the configured local database; `npx prisma generate` passed and `npx prisma migrate status` confirmed all migrations applied.
- Live account writes and responsive/keyboard review were not performed.

## Notes
- Before releasing either app, deploy the backend migration and regenerate Prisma Client. Existing users need full names entered through Edit Account and must sign in again to refresh their cached identity.
- Existing email database values are retained; the application no longer edits or displays email.
