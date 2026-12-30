# Larger Monitor with Three Visible Hourly Rows

Date: 2026-12-30

## Summary
- Enlarged the selected monitor's line name, brand text, running model, clock/date, model history, summary figures and labels, hourly values, table headings, legend, footer controls, and ticker for viewing the TV from a distance.
- Reorganized model history into a horizontal strip to retain room for the larger content.
- The hourly viewport now fits exactly three rows, retaining all 24 hourly records in the scrollable table. Remaining viewport height determines row height, with a readable minimum on short screens.
- Center the current hour within the three-row viewport when data updates or layout changes. Align manual vertical scrolling to row boundaries. Keep the first and last hours reachable with Home/End keys in the labeled, focusable scroll region.
- The larger minimum sizing can require page scrolling on very short screens and mobile; 1280×720 and larger checked TV viewports fit within the screen. Narrow screens retain horizontal table scrolling.

## Affected Areas
- `src/app/display/page.jsx`: monitor typography, compact model history, measured three-row viewport, scroll snapping, and scoped resize observation with cleanup.
- `e2e/display.spec.js`: exact three-row geometry, all 24 records retained, first/last hour keyboard scrolling, larger type, current-hour visibility, light/dark themes, and six viewport sizes.

## Verification
- `npm run lint`: passed.
- Isolated `npm run dev -- -p 3026 -H localhost` with local API URL variables: started successfully. Inspected controlled-data screenshots at 1280×720, 1920×1080, 1024×576, and 390×844.
- `npx --prefix frontend playwright test --config=/tmp/display-fit-dev-playwright.config.mjs display.spec.js --workers=1`: all 8 tests passed against the isolated development server.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3001 NEXT_PUBLIC_API_BASE_URL_DEV=/studio/api npm run build` in the isolated frontend copy: passed, including lint and static generation.
- `npx playwright test --config=/tmp/display-fit-dev-playwright.config.mjs display.spec.js --workers=1` from `frontend`: all 8 tests passed again against the local built application.
- Read-only browser check using the existing local backend: 24 rendered records, approximately 3.001 visible rows, no horizontal document overflow at 1280×720, and no browser page errors. Captured a dark-theme screenshot.
- `git diff --check`: passed.

## Local Preview
- Running from `/tmp/display-readable.0J6JuH` at `http://localhost:3026/display`, using the existing backend on local port 3001 through the same-origin API proxy.
- Representative controlled-data screenshots: `/tmp/display-three-rows-1280.png` and `/tmp/display-three-rows-1920.png`.
- No dependency or environment-file changes, commit, push, deployment, or remote server modification. Port 3008 retains the previously deployed version, as requested.
