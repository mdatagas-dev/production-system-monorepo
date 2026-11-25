# Remove Edit Password Input

Date: 2026-11-17

## Summary
- Remove the password input from Edit Account. Profile updates omit password; the backend retains the existing hash.
- New accounts continue submitting the default via a hidden field. Reset is available through the account-table action.

## Affected Areas
- `src/components/form/formUser.jsx`
- `e2e/account-password-default.spec.js`

## Verification
- `npm run build`: first run failed collecting /_not-found; rerun completed (existing minimatch ESLint error remains).
- `npx playwright test e2e/account-password-default.spec.js --workers=1`: 2 passed after scoping the error-toast locator and rebuilding after a Next runtime error; verifies new-account default and edit payload without password.
- `git diff --check`: passed.
- Browser checks use mocked account APIs; no live account changed.
