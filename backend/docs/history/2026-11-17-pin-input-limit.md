# Enforce PIN Input Limit

Date: 2026-11-17

## Summary
- Replace number input with a numeric-keyboard text input so maxLength is enforced.
- Restrict PIN input to 1–5 ASCII digits and sanitize non-digit input.
- Reject malformed or oversized PIN creation requests in the backend before database access.

## Affected Areas
- `src/components/form/formPin.jsx`, `e2e/pin-input-limit.spec.js`.
- Backend `src/routes/pin.js`, `test/pin-validation.test.js`.

## Verification
- `node --test ../be-production-v2/test/pin-validation.test.js`: passed.
- `npm run build`: completed; existing minimatch ESLint error remains.
- `npx playwright test e2e/pin-input-limit.spec.js --workers=1`: passed; covers length, non-digits and leading zero input.
- `git diff --check`: passed.
- No live PIN records changed. Backend still stores PINs numerically, so leading zeros are not retained in storage.
