# Public Login URL

Date: 2026-11-24

## Summary
- Serve login at `/auth/login` while keeping other application routes and assets under `/studio`.
- Redirect `/studio/auth/login` to the public login URL, preserving query parameters.
- Send logout, missing-user, invalid-user, and expired-session redirects directly to `/auth/login`.

## Affected Areas
- `src/middleware.js`, authentication client layout, and header/sidebar logout handlers.
- Login and live CRUD E2E navigation, Playwright readiness URL, and README URL guidance.
- Login regression coverage includes old URLs, successful/failed login, missing/expired sessions, logout, and mobile reload. The Studio navigation test now waits for hydrated links before reading them.

## Verification
- Checks ran in an isolated copy at `/tmp/production-login-check.DovCJk`, sharing installed dependencies without touching the existing development server's build output.
- Before the fix, `npx playwright test e2e/login.spec.js --grep 'renders login page' --workers=1` failed because `/auth/login` returned 404.
- `npm run dev -- -p 3005` and `npx playwright test e2e/login.spec.js e2e/studio-prefix.spec.js --workers=1`: 11 passed.
- `npm test`: 120 passed.
- `npm run lint`: failed with the previously documented dependency error, `The requested module 'minimatch' does not provide an export named 'default'`.
- `npm run build`: exit 0; emitted the same existing ESLint dependency error during its lint stage.
- `npx playwright test e2e/login.spec.js e2e/studio-prefix.spec.js --workers=1` against the production build: 11 passed.
- `git diff HEAD~1 --check`: passed.

## Notes
- Authentication API calls were mocked for E2E tests; no production login or data mutations were performed.
- Production activation requires rebuilding/restarting the frontend. External proxies must forward `/auth/login` as well as `/studio/*`; proxy configuration and deployment were not changed.
- Middleware uses conditional paths without an explicit matcher so the public URL can be handled outside the global base path. Reference: [Next.js 15 middleware documentation](https://nextjs.org/docs/15/app/api-reference/file-conventions/middleware).
