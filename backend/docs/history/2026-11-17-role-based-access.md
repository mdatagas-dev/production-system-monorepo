# Role-Based Access

Date: 2026-11-17

## Summary
- Resolve Admin, ENG, IT, ppc and QC roles consistently in login, sessions and account listing/writes.
- Admin inherits superuser UPH, registration visibility and weighing access. Repair accepts QC or Admin.
- Support legacy user/department and superuser accounts without rewriting production data.
- Account creation accepts omitted department/section; retain database columns for compatibility.

## Verification
- `node --test ../be-production-v2/test/repair-access.test.js ../be-production-v2/test/baseline.test.js` from frontend: 11 passed.
- Repair access test rerun with direct QC/Admin and conflicting department cases: passed.
- `node --check ../be-production-v2/src/routes/users.js`: passed.
- `git diff --check`: passed.
- Live database writes and production sessions were not tested or changed.

## Notes
- Deploy together with frontend role changes. Existing sessions are normalized on authenticated requests.
- Existing database columns remain; no migration or data deletion is required.
