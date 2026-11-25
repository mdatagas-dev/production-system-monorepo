# Phase 0 baseline

Recorded 2026-08-23 against backend commit `b32ac6c`.

## Contract source

`API.md` is the backend contract. It documents cookie-session authentication, protected route groups, and the current response shapes.

## Client assumptions found

The likely companion at `../prod-ac-system/frontend` targets `http://localhost:2010`, sends cookies, and uses `idregist` for scan/history requests. It expects the endpoints documented in `API.md`.

`../ac-system-dynamic/apps/frontend` also uses this route family but requests several endpoints and `.xlsx` exports absent from this backend. Treat it as a different API revision until confirmed.

## Baseline checks

- `npm test`: native Node test suite; verifies login-body validation and unauthenticated rejection for every protected route group, including scanning and export paths.
- `npm run check`: JavaScript syntax plus Prisma schema validation.
- Database connectivity: `printf 'SELECT 1;\n' | npx prisma db execute --stdin` succeeds.
- Redis connectivity: `PING` succeeds with `REDIS_URL` from `.env`.

## Phase 0 code change

`src/index.js` now loads `.env` before Redis/Prisma-dependent route imports, exports `createApp()` for tests, and starts the server only when run directly. HTTP routes and request/response flow are unchanged.

## CORS configuration

Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins. It defaults to an empty list, preserving the prior behavior of rejecting browser cross-origin requests. `test/baseline.test.js` covers allowlisted and rejected preflight requests.
