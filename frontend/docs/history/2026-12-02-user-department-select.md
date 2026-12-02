# User Department Dropdown

Date: 2026-12-02

## Summary
- Replace the free-text department input with the shared Select component in user create/edit forms.
- Offer ENG, IT, ppc, and QC, with translated labels/placeholders and required selection.
- Prefill existing values with case-insensitive matching. Preserve an existing department outside the standard list as an additional option when editing that account.
- Update browser fixtures and the user contract reference. Backend validation and storage remain unchanged.

## Verification
- Frontend `npm run lint`: passed.
- Frontend `npm run build`: passed.
- Frontend `npx playwright test e2e/user-crud.spec.js e2e/user-password-default.spec.js --workers=1`: 8 passed, including visible dropdown selection, edit prefill, changed submission, and preservation of a nonstandard legacy department.
- `git diff --check`: passed.
- Live CRUD fixture updated but not run; dedicated manual mobile/tablet checks were not run.
