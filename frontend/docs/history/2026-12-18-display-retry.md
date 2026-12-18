# Display polling recovery

Date: 2026-12-18

## Summary
- Limit dashboard requests to batches of three. Retry once after 500 ms with a five-second timeout per attempt. Skip overlapping polls and cancel requests on navigation.
- Keep previous totals for matching lines and distinguish stale or unavailable values from zero output.

## Affected Areas
- src/app/display/page.jsx and e2e/display.spec.js

## Verification
- npm run lint and npm run build passed.
- npx playwright test e2e/display.spec.js --workers=1 passed all six Chromium tests after the build completed. The first run started before the prerender manifest existed.
- Tested the production build locally instead of running a separate development server. Physical TV behavior remains unverified pending deployment.
