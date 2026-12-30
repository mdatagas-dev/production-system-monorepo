# Larger Hourly Table Content

Date: 2026-12-30

## Summary
- Increased only the hourly table's time slots, target, result, and achievement values following user review of the TV layout.
- Desktop numeric text now uses `clamp(2rem, 4vh, 2.75rem)` and time text uses `clamp(1.5rem, 3.5vh, 2.25rem)`, approximately 25–35% larger at the checked TV sizes. Mobile values are 1.75rem and 1.375rem respectively.
- Reduced table cell padding and the time/status gap so at least three rows still fit on short desktop screens. Summary cards, header, model history, and calculations retain the preceding TV-fit behavior.

## Affected Areas
- `src/app/display/page.jsx`
- `e2e/display.spec.js`: enforce larger numeric and time text while retaining six viewport checks, at least three visible desktop rows, and an unobscured current-hour row.

## Verification
- `npm run lint`: passed.
- `npx playwright test --config=/tmp/display-fit-dev-playwright.config.mjs display.spec.js -g balances --workers=1`: passed against the isolated development server.
- `docker build --platform linux/amd64 --build-arg NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://backend:3001 -t gas-production-frontend:20261230-display-table-3008 /tmp/gas-table-size-deploy-20261230/frontend`: passed, including lint and static generation.
- `npx playwright test --config=/tmp/display-container-playwright.config.mjs display.spec.js --workers=1`: all 8 tests passed against the final Linux container with mocked API data.
- Read-only checks of the deployed WM line: numeric text 34px and time text 25.5px at both 1280×720 and 1024×576; approximately 5.2 and 3.1 rows visible respectively, with the current-hour row fully visible. No horizontal document overflow at these sizes or 390×844, and no browser page errors. Inspected the deployed desktop screenshot.
- Frontend health check passed; API readiness reported PostgreSQL and Redis OK. All 12 other container identities, image names, and start times unchanged.
- `git diff --check`: passed.

## Deployment and Rollback
- Updated only the frontend at `https://192.128.69.69:3008/display`. Built from a fresh copy of the server frontend source, overlaid only the display page, and synchronized that page into the server checkout after verification.
- Release: `/home/sysadmin/var/www/gas-production-releases/20261230-display-table-3008`.
- Image: `localhost/gas-production-frontend:table-20261230`, also tagged as `docker.io/library/gas-production-frontend:latest`. Retained the existing Docker-format health-check wrapper.
- Transfer SHA-256 matched locally and remotely: `f167eedba2826df568e9f2c441ec4ac5957538cbcee27d4164057783c2ae4751`.
- Rollback image: `localhost/gas-production-frontend:rollback-before-table-20261230`; previous page: `display.page.before.jsx` in the release.
- To roll back, retag that image as `docker.io/library/gas-production-frontend:latest`, restore the saved page, and run `podman compose --env-file .env.docker -f compose.yaml up -d --no-build --no-deps frontend` from `/home/sysadmin/var/www/production-system-monorepo`.
- No backend restart, migration, database change, commit, or push.

## Follow-up Enlargement After User Review
- Increased the hourly figures again after the user reported they were still too small. Desktop numeric values now use `clamp(2.75rem, 6vh, 4rem)` with tighter line height; times use `clamp(2rem, 4.75vh, 3rem)`. Reallocated column widths to 34% / 12% / 16% / 22% / 16% and tightened table padding to retain three rows on short TVs.
- Summary cards, model history, and the page header retain their preceding sizes. Mobile numeric and time text are now 2rem and 1.5rem.
- `npm run lint`: passed. The updated viewport regression passed against the isolated dev server; all 8 display E2E tests then passed against the final Linux container.
- `docker build --platform linux/amd64 --build-arg NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://backend:3001 -t gas-production-frontend:20261230-display-table-large-3008 /tmp/gas-table-large-deploy-20261230/frontend`: passed, including lint and static generation. Inspected mocked-data screenshots at 1280×720 and 1024×576.
- Deployed only the frontend to port 3008, using a fresh server-source baseline and overlaying the display page. Synced that same page into the server checkout after verification.
- Latest release: `/home/sysadmin/var/www/gas-production-releases/20261230-display-table-large-3008`; image: `localhost/gas-production-frontend:table-large-20261230`, also tagged as the existing frontend `latest` image, with its health check retained.
- Verified matching local/remote transfer SHA-256: `aaea5db87555e14b85f37c2a8179305b11f3be82f2b12d627d40587a39c73b27`.
- Latest rollback image: `localhost/gas-production-frontend:rollback-before-table-large-20261230`; previous page saved as `display.page.before.jsx` in the latest release. The same targeted rollback command described above applies using this tag and source backup.
- Live WM checks: numeric text 46.75px at both TV sizes, versus 34px in the previous deployment; times 34.2px at 1280×720 and 34px at 1024×576, versus 25.5px before. Approximately 4.9 and 3.0 rows remain visible respectively. Current-hour row fully visible and all five columns fit at both TV sizes.
- No horizontal document overflow at either TV size or on mobile; no browser page errors; API ready with PostgreSQL and Redis OK; frontend healthy; all 12 other container identities, images, and start times unchanged. Evidence saved in the latest release's `browser-verification.json` and `verification.json`.
