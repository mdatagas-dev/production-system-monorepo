# Remove login rate limit

At the user's request, removed the per-IP login failure counter and 10-minute lockout. Required credentials, bcrypt password verification, sessions, and logout remain in place. Existing `login_fail:*` keys are ignored and expire naturally.

Deployed only the login route change to `gas-production-backend-1`, preserving its existing cookie behavior and other application files. Updated the server source checkout as well. Other containers, including the separate monitor on port 3011, were not recreated.

- Release: `/home/sysadmin/var/www/gas-production-releases/20261230-login-no-limit`.
- Image: `localhost/gas-production-backend:no-login-limit-20261230`, also tagged `docker.io/library/gas-production-backend:latest`.
- Rollback image: `localhost/gas-production-backend:rollback-before-login-no-limit-20261230`. Original runtime and source login routes are backed up in the release directory. Retag the rollback image, restore `login.source.before.js` to the server checkout, and recreate only the backend with `podman compose --env-file .env.docker -f compose.yaml up -d --no-build --no-deps backend`.
- Verification: backend healthy; frontend proxy `/studio/api/ready` HTTP 200 with PostgreSQL and Redis OK; six consecutive invalid test-user logins returned 401 rather than 429. Existing-user credentials were not exercised on production.
- Local tests: `node --test backend/test/*.test.js`: 42 passed, 3 skipped, 0 failed. New regression test covers repeated unknown-user and wrong-password attempts, stale lockout state, and successful login afterward.
