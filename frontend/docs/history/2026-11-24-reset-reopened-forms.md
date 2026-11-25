# Reset Reopened Forms

Date: 2026-11-24

## Summary
- Recreate User, Line, UPH, and PIN create forms whenever their dialog closes, clearing native fields and custom component state before the next opening.
- Clear user edit targets and form errors on all dialog close paths, including Escape and backdrop dismissal; key edit forms by user ID.
- Make uncontrolled Select and DatePicker follow native form reset events, including dropdown search/open state. Controlled values remain owned by their parent.
- Preserve entered data while a save fails and the dialog remains open. Preserve successful PIN feedback when closing its form.

## Audit
- User create stayed mounted without any reset; Line/UPH/PIN dialogs also stayed mounted across dismissal.
- Repair already recreates its form on opening and after save, and clears its controlled model selection.
- Model and BOM create forms navigate to their lists after successful save. Scanning registration resets and navigates after save; these flows do not reuse the persistent create dialogs fixed here.

## Verification
- `npm test` in the isolated copy: 124 passed.
- `npm run dev -- -p 3005` and `npx playwright test e2e/form-reset.spec.js --workers=1`: 7 passed. Covers user save/reopen, Cancel, Escape, backdrop, and Line/UPH/PIN dismiss/reopen.
- `npm run build`: exit 0 with the existing minimatch ESLint dependency error during the lint stage.
- `npm run lint`: blocked by the existing minimatch default-export dependency error.
- `npx playwright test e2e/form-reset.spec.js --workers=1` against the production build: 7 passed.
- `git diff --check`: passed.
- Build and browser checks ran in `/tmp/production-login-check.DovCJk`; API responses were mocked and no live users or production records were created.
