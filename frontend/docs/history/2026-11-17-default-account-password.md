# Default Account Password

Date: 2026-11-17

## Summary
- Show the requested default password in an inline status notice styled like a toast, with an information icon and left accent border for new accounts and submit it through a hidden field; edits retain an empty password field to preserve the stored password.
- New-account forms no longer expose an editable password input.

## Affected Areas
- `src/components/form/formUser.jsx`
- `e2e/account-password-default.spec.js`

## Verification
- `npm run build`: exit 0; ESLint phase reports the existing minimatch default-export error.
- `npm run lint`: failed with the same dependency error.
- `npx playwright test e2e/account-password-default.spec.js`: new-account inline notice, hidden input and submitted FormData checks passed.
- Attempted edit-page browser coverage failed because the mocked edit form did not render; this scenario remains unverified and was excluded from the retained focused test.
- No live account writes were performed. Existing-password preservation was reviewed in the form condition.
