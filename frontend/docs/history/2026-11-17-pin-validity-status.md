# PIN Validity Status

Date: 2026-11-17

## Summary
- Add a status column to Auth Production PINs: Valid, Expired, Not yet valid, or Invalid date.
- Match the existing backend rule: a PIN is valid only for its stored calendar date on the current WIB day.
- Use text, icons and semantic colors; support Indonesian/English and automatic midnight rollover.

## Affected Areas
- `src/app/pin/create/page.jsx`
- `src/lib/pinStatus.mjs`
- `test/pin-status.test.mjs`
- `e2e/pin-status.spec.js`

## Verification
- `node --test test/pin-status.test.mjs`: passed; checks WIB midnight boundaries and invalid dates.
- `npm run build`: exit 0; existing minimatch ESLint default-export error remains.
- `npm run lint`: blocked by the same dependency error.
- `npx playwright test e2e/pin-status.spec.js --workers=1`: 2 passed; checks all dated states and rollover in Indonesian/English using mocked PINs.
- `git diff --check`: passed.
- No live PINs were created, deleted or changed. Manual mobile/tablet and keyboard review was not performed.
