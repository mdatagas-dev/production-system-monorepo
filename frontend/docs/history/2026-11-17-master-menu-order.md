# Master Menu Order

Date: 2026-11-17

## Summary
- Move Account from System to Master and order Master as Account, Model, Line, Bomlist, UPH in both sidebar implementations.
- Preserve menu destinations, role access and remaining groups. Existing translations show Akun in Indonesian and Account in English.

## Verification
- `npm run build`: exit 0; existing minimatch ESLint export error remains.
- `npx playwright test e2e/sidebar-menu-order.spec.js --workers=1`: 2 passed; verifies complete navigation order in Indonesian and English. Corrected initial test expectations to match existing Indonesian translations.
- `git diff --check`: passed.
