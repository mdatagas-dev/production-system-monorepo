# Role-Based Menu Access

Date: 2026-11-17

## Summary
- Replaced department menu rules with Admin, ENG, IT, ppc, and QC roles. Admin sees every menu.
- Removed department and section fields from account forms and tables; the header and scan titles now use role.
- Legacy superuser/admin accounts resolve to Admin; legacy user accounts resolve to their previous department role. Explicit new roles take precedence.

## Affected Areas
- Both sidebar components, account form/table, header, registration and scan history pages.
- `src/lib/userRoles.mjs` and `test/user-roles.test.mjs`.
- Companion backend changes in `../be-production-v2` support account writes and existing server access checks.

## Verification
- `node --test test/user-roles.test.mjs`: passed.
- `npm run lint`: blocked by minimatch default-export dependency error.
- `npm run build`: completed with exit 0; its ESLint phase reports the same error.
- `npm run dev -- --port 3017`: started; HTTP GET `/scan-ac/auth/dashboard/create` returned 200.
- `git diff --check`: passed.
- Browser interaction, keyboard, responsive checks and live account saves were not performed.

## Notes
- No database records or columns were deleted. Deploy matching backend changes; no schema migration is needed.
- This replaces existing menu rules and server checks; it does not introduce route authorization for every menu.
