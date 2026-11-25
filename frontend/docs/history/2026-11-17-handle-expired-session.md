# Handle Expired Sessions

Date: 2026-11-17

## Summary
- Notify the application layout when an authenticated API request returns 401, clear the local user, and redirect protected routes to login.
- Safely handle malformed locally stored user data.

## Affected Areas
- `src/lib/fetchWithAuth.js`
- `src/app/auth/clientlayout/page.jsx`

## Verification
- `git diff --check` passed.
- Automated tests and browser verification were not run.
