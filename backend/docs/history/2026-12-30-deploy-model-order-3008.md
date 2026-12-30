# Deploy Dashboard Model Order to Port 3008

Date: 2026-12-30

- Deployed the authorized dashboard fix: models follow their earliest scan timestamp, including across midnight. Removed the final array reversal.
- Compared the active route against the local file: only the three query order clauses and final array reversal differed.
- Built Docker-format image `localhost/gas-production-backend:model-order-20261230` from the active backend image, replacing only `/app/src/routes/rdps.js`. Updated the server checkout and recreated only `gas-production-backend-1` with the existing Compose configuration.
- Release and backups: `/home/sysadmin/var/www/gas-production-releases/20261230-model-order`. Rollback image: `localhost/gas-production-backend:rollback-before-model-order-20261230`. Retag it as `docker.io/library/gas-production-backend:latest`, restore `rdps.checkout.before.js` to the server checkout, and recreate only the backend to roll back.
- Cleared three `dashboardUphAC:*` cache keys. Database, Redis sessions, frontend, and other containers retained; all other container IDs verified unchanged.
- Validation: six dashboard/display tests passed; image syntax check passed; deployed dashboard handler queried production successfully and returned `WF105N1` (54), then `WF105M3` (61). HTTPS port 3008 `/studio/api/ready` reported PostgreSQL and Redis OK.
