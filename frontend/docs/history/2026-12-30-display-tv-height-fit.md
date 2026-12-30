# Fit Display Detail to TV Height

Date: 2026-12-30

## Summary
- Responded to the user's TV photo showing oversized content and a clipped current-hour row.
- Reduced model, summary, and hourly table typography and vertical spacing. Desktop values now scale within rem-based bounds using viewport height; mobile retains fixed readable sizes.
- Added a compact header, model history, and summary treatment for desktop viewports at most 640px tall. Reduced table and footer padding, prevented column heading wrapping, and kept the toolbar from shrinking into the rows.
- Preserved hourly calculations, polling, exports, themes, and mobile horizontal table scrolling.

## Affected Areas
- `src/app/display/page.jsx`
- `e2e/display.spec.js`: checks two model histories, five-digit totals, six viewport sizes, at least three visible hourly rows on desktop, and an unobscured current-hour row.

## Verification
- `npm run lint`: passed.
- `node --test test/display-state.test.mjs`: 3 passed.
- Isolated `npm run dev -- -p 3026 -H localhost` with local API URL variables: started successfully. Inspected mocked-data screenshots at 1024×576, 1280×720, 1366×768, and 1920×1080.
- `npx playwright test --config=/tmp/display-fit-dev-playwright.config.mjs display.spec.js --workers=1`: 8 passed against the isolated development server.
- `docker build --platform linux/amd64 --build-arg NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://backend:3001 -t gas-production-frontend:20261230-display-fit-3008 /tmp/gas-display-deploy-20261230/frontend`: passed, including lint and static generation.
- `npx playwright test --config=/tmp/display-container-playwright.config.mjs display.spec.js --workers=1`: 8 passed against the final Linux image with mocked API data.
- Read-only checks of the actual deployed WM line: approximately 5.8 visible rows at 1280×720 and 3.5 at 1024×576; current-hour row fully visible at both sizes; no document overflow on desktop or 390×844 mobile; no browser page errors.
- Final frontend healthy; all 12 other container identities, images, and start times unchanged.
- `git diff --check`: passed.

## Deployment and Rollback
- Updated only the frontend serving `https://192.128.69.69:3008/display`, retaining the server source as the build baseline and overlaying the display page. Synchronized only that page back to the server checkout after verification.
- Release: `/home/sysadmin/var/www/gas-production-releases/20261230-display-tv-fit-3008`.
- Final image: `localhost/gas-production-frontend:tv-fit-20261230`, tagged as the existing `docker.io/library/gas-production-frontend:latest`. A Docker-format wrapper preserves the existing health check under Podman.
- Transfer SHA-256 matched locally and remotely: `fec6aeb2e2b68f553f810c239ef4a83bfca8c77650a8f2e2c0e522634577ef25`.
- Rollback image: `localhost/gas-production-frontend:rollback-before-tv-fit-20261230`. Previous page saved as `display.page.before.jsx` in the release.
- To roll back, retag the rollback image as `docker.io/library/gas-production-frontend:latest`, restore the previous page, and run `podman compose --env-file .env.docker -f compose.yaml up -d --no-build --no-deps frontend` from `/home/sysadmin/var/www/production-system-monorepo`.
- No backend restart, migration, database change, commit, or push. Port 3011 remains removed.
