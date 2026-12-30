# Overnight Display Hours

Date: 2026-12-30

## Summary
- Order the public monitor timeline from 07:00 WIB through 07:00 the next day, so evening production stays visible after midnight.
- Determine past/current/future status and latest active model using production-day order. Keep 23:00–00:00 current through the entire hour.
- Extract display state and Jakarta date/time helpers into `src/lib/displayState.mjs` for direct regression tests. Preserve polling and API contracts.

## Affected Areas
- `src/app/display/page.jsx`
- `src/lib/displayState.mjs`
- `test/display-state.test.mjs`
- `e2e/display.spec.js`

## Verification
- New unit tests failed against the original timeline and active-model selection before the fix; all 3 now pass, including 00:00, 06:59, 07:00, 16:00, and 23:59 boundaries.
- `npm run lint`: passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3001 NEXT_PUBLIC_API_BASE_URL_DEV=http://127.0.0.1:3001 npm run build`: passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3001 npx playwright test e2e/display.spec.js --workers=1`: 7 passed against the local production build with mocked API data. Includes the overnight total of 220, current-hour output of 15, achievement of 37.5%, and desktop/mobile viewport checks.
- `npm test`: 154 passed, 5 failed in unchanged `test/andon-scan.test.mjs` because its scan-validation mock does not provide `collectScanErrors`. Failing cases:
  - scan page sends PASS only after confirmed save; backend rejection sends FAIL
  - Save triggers alarms for carton and BOM mismatches before POST
  - Tab-triggered submit restores input focus only after the fieldset is enabled
  - failed submit keeps focus in the error dialog instead of the input
  - network/server/malformed save outcomes never signal PASS or FAIL and keep input
- `git diff --check`: passed.

## Notes
- After authorization, deployed only to the separate monitor on port 3011. See `2026-12-30-deploy-uph-port-3011.md`. No commit or push was performed.
