# Public Display URL

Date: 2026-11-24

## Summary
- Serve the public production monitor at `/display` without login while retaining `/studio` for application routes and assets.
- Rewrite the public URL internally and redirect `/studio/display` to `/display`, preserving line selection and other query parameters.
- Use direct public URLs for line selection and return-to-picker links so Next.js does not add the application base path.
- Document the public URL and external proxy forwarding requirement in README.

## Verification
- Local `curl http://localhost:3000/display`: HTTP 200.
- `npm test`: 124 passed.
- `npm run dev -- -p 3005` and `npx playwright test e2e/display.spec.js e2e/login.spec.js --workers=1`: 11 passed.
- `npm run build`: exit 0 with the existing minimatch ESLint dependency error during linting.
- `npm run lint`: blocked by the same existing minimatch default-export dependency error.
- `npx playwright test e2e/display.spec.js e2e/login.spec.js --workers=1` against the production build: 11 passed, including anonymous line selection, legacy redirect query preservation, and login regressions.
- `git diff --check`: passed.
- Tests/build used `/tmp/production-login-check.DovCJk`; browser data was mocked and no production records were changed.

## Notes
- Rebuild/restart the production frontend to activate this route. External proxies must forward `/display`, `/auth/login`, and `/studio/*`; no proxy settings or deployment were changed.
