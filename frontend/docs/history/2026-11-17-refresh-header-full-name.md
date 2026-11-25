# Refresh Header Full Name

Date: 2026-11-17

## Summary
- Header previously read the login snapshot from localStorage, leaving the fallback name visible after a profile edit.
- Refresh the signed-in account's full name from the account API when entering authenticated pages and synchronize the cached identity.
- Ignore mismatched accounts and stale responses after navigation. Preserve cached identity on failed refresh; existing session-expiry handling remains active.

## Affected Areas
- `src/app/auth/clientlayout/page.jsx`
- `e2e/account-header-name.spec.js`

## Verification
- `npm run build`: exit 0 with the existing minimatch ESLint export error.
- `npx playwright test e2e/account-header-name.spec.js --workers=1`: passed; verifies saved name replaces the fallback in header and localStorage without signing in again.
- `git diff --check`: passed.
- Test uses mocked account data; no live profile was changed.
