# Deploy Overnight UPH Fix to Port 3011

Date: 2026-12-30

Status: Retired and removed at the user's request later on this date. The release paths and images below no longer exist. The shared display now runs on port 3008; see `2026-12-30-deploy-display-readability-3008.md`.

## Summary
- Updated the existing separate monitor at `http://192.128.69.69:3011/display` after user authorization. Kept port 3008 and all other applications running unchanged.
- Deployed a dedicated backend and Redis cache for this monitor, retaining the exact database URL used by the existing backend. The previous monitor used the shared backend.
- Built the backend from the existing server image with only the patched `rdps.js`. Built the frontend locally for Linux amd64 with its API proxy pointing to `http://monitor-api:3001`.
- Set a dedicated session cookie name for 3011, so cookies from other ports cannot affect public UPH requests or be overwritten by this instance. The default cookie name for existing deployments remains unchanged.
- Published only frontend port 3011. Backend and Redis have no host port bindings. Set CPU, memory, and process limits; mount existing uploads read-only for monitor image access.
- No schema migration, data replacement, shared-backend restart, commit, or push.

## Deployment Artifacts
- Server release: `/home/sysadmin/var/www/gas-production-display/releases/20261230-uph-3011`.
- Current release link: `/home/sysadmin/var/www/gas-production-display/current`.
- Compose configuration: `compose.display.yaml` in the release directory. Dedicated API credentials are stored only in a server-side file with mode 0600 and are not committed.
- Frontend image: `localhost/gas-production-display:20261230-uph-3011`.
- Backend image: `localhost/gas-production-display-api:20261230-uph-3011-isolated`.
- Transferred frontend archive SHA-256: `506747c9a8a89e046430f257388b8b46582c9b4531ec24e1e21d0d8f386f647c`; local and remote hashes match.
- Previous release and frontend image remain available for rollback. From the previous release directory, `DISPLAY_IMAGE=localhost/gas-production-display:20261229 podman compose -f compose.display.yaml up -d --no-build --no-deps display` restores the earlier monitor without changing other applications.

## Verification
- Built with `docker build --platform linux/amd64 --build-arg NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://monitor-api:3001 -t gas-production-display:20261230-uph-3011 frontend`: passed.
- All three monitor services report healthy. `/studio/api/ready` returns HTTP 200 with PostgreSQL and Redis checks OK.
- Compared container IDs and start times before/after deployment: all 11 other running containers unchanged, including the shared frontend, backend, PostgreSQL, and Redis.
- Compared the port 3008 listener and PID before/after deployment: unchanged.
- Compared environment values without displaying credentials: identical database URL, different Redis URL.
- Actual production API initially showed 220 units with no output at 01:00 through the old backend. The dedicated backend recovered 29 after-midnight scans, bringing the total to 249.
- Read-only Playwright verification against the deployed monitor passed at desktop and mobile viewports. At the final browser check, continued scanning had raised current-hour output to 30, achievement to 75.0%, and total to 250. The 23:00 row retained 45 units and the timeline began at 07:00.
- Server verification evidence is saved as `verification.json` in the release directory; a pre-deployment container snapshot is retained with restricted permissions for comparison.

- After the requested rollback and reapplication, verified the final monitor with another application's cookie present: 01:00 output was 40 units, total 264, the 23:00 row retained 45 units, and the other cookie remained unchanged. All three services were healthy; the 3008 listener/PID and all 11 other container IDs/start times remained unchanged.
