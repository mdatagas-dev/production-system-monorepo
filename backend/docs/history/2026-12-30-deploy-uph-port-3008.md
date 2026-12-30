# Deploy Overnight UPH Fix to Port 3008

Date: 2026-12-30

## Summary
- After explicit user authorization, deployed the tested overnight scan timestamp filter to the backend serving HTTPS port 3008.
- Built from the running backend image and replaced only `src/routes/rdps.js`. Login and authentication files are identical to the previous image; cookie/session settings, Redis, database, uploads, and frontend remain unchanged.
- Recreated only `gas-production-backend-1` using `podman compose --env-file .env.docker -f compose.yaml up -d --no-build --no-deps backend`. No migration or other service restart.
- Removed only the 10 cached `dashboardUphAC:*` entries so the next dashboard reads use the fixed aggregation. Session cache entries were retained.
- Updated the same route in the server source checkout so subsequent source builds retain the fix.

## Artifacts and Rollback
- Release directory: `/home/sysadmin/var/www/gas-production-releases/20261230-uph-3008`.
- New image: `localhost/gas-production-backend:uph-20261230`, also tagged as the existing Compose image `docker.io/library/gas-production-backend:latest`.
- Previous image: `localhost/gas-production-backend:rollback-before-uph-20261230`.
- Original route backup: `rdps.before.js` in the release directory. Pre-deployment container configuration and listener snapshots have restricted permissions.
- To roll back, retag the previous image as `docker.io/library/gas-production-backend:latest`, restore the backed-up route to the server checkout, and run the same targeted Compose command above.

## Verification
- `node --test backend/test/dashboard-midnight.test.js frontend/test/display-state.test.mjs` from repository root: 6 passed.
- New image built with `podman build --format docker` to preserve the existing health check. Syntax check in the image passed.
- Backend reports healthy; HTTPS `/studio/api/ready` returns PostgreSQL and Redis OK; `/auth/login` returns HTTP 200. Existing-user login was not exercised with user credentials.
- Actual port 3008 PACKING OUTPUT response previously returned 155 units with zero after-midnight output. After deployment, returned 46 units at 01:00, 39 at 02:00, 3 at 03:00, and total 243.
- Compared IDs and start times: all 13 other running containers unchanged, including the frontend, PostgreSQL, shared Redis, and all port 3011 services.
- Compared database/session environment values before/after and login/authentication file SHA-256 hashes against the rollback image: unchanged.
- Deployment evidence saved as `verification.json` in the release directory.
