# User Password Input

Date: 2026-12-02

## Summary
- Replace the hidden default password and notice with a visible masked password input using the shared visibility toggle.
- Require a password when creating a user. Allow an optional replacement when editing; a blank value preserves the existing hash.
- Reject missing, non-string, and whitespace-only registration passwords in the API. Passwords continue to be hashed with bcrypt.

## Affected Areas
- `src/components/form/formUser.jsx`
- `../backend/src/routes/users.js`
- User CRUD browser tests, live CRUD fixture, and backend registration test.

## Verification
- `node --test backend/test/user-fullname.test.js`: 1 passed, including invalid-password cases and bcrypt verification.
- Frontend `npm run lint`: passed.
- Frontend `npm run build`: passed.
- Frontend `npx playwright test e2e/user-password-default.spec.js e2e/user-crud.spec.js --workers=1`: 6 passed.
- `git diff --check`: passed.
- Live CRUD test was updated but not executed because it requires a live backend. Dedicated mobile/tablet and manual dev-server checks were not run.

## Notes
- The separate reset-password action retains its existing behavior.
