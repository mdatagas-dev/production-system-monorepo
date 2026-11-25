# Account Password Reset

Date: 2026-11-17

## Summary
- Localize reset action labels, dialog titles, confirmation copy and success messages for Indonesian/English.
- Add a reset-password action to each account row with an accessible confirmation dialog identifying the target account and default password.
- Disable confirmation/cancellation during the request; report failures in the dialog and success in the existing toast.
- Add a backend endpoint for Admin/IT, matching existing account-management menu access. Store only a bcrypt hash of the fixed default and leave all other account fields unchanged.

## Affected Areas
- `src/app/auth/dashboard/dashboardClient.jsx`
- `e2e/account-reset-password.spec.js`
- Companion backend: `src/routes/users.js` and `test/reset-password.test.js`.

## Verification
- Resolved the live `Not Found` report by restarting the stale local backend process. Authenticated HTTP POST to the running reset endpoint with an invalid ID returned the expected 400 validation response. A temporary diagnostic session used a 30-second expiry; no account password was changed.
- `node --test ../be-production-v2/test/reset-password.test.js`: passed; covers permissions, invalid ID, hashing, missing account and field isolation.
- `npm run build`: exit 0 with the existing minimatch ESLint export error.
- `npm run lint`: blocked by the same minimatch dependency error.
- `npx playwright test e2e/account-reset-password.spec.js`: 2 passed (Indonesian and English); covers cancellation without a request, confirmation, error feedback, retry and success toast. Initial runs exposed ambiguous locators during modal transitions; scoped table actions and cleared old error state on success.
- `git diff --check` in both repositories: passed.
- No live account passwords were changed. Existing authenticated sessions are not revoked by resetting the stored password.

## Notes
- Restart/release the backend together with frontend changes. No database migration required.
