# Fix Display Line Endpoint

Date: 2026-11-24

## Summary
- Fix the public display line picker to request `/line` instead of the nonexistent `/master/line` API endpoint.
- The frontend display route already returned HTTP 200; its visible Not Found message came from the line API's HTTP 404 response.
- Preserve public access, hidden-line filtering, and selection of an individual production monitor.

## Verification
- Read-only local checks confirmed `/studio/display` returns 200, backend `/master/line` returns 404, and backend `/line` returns 200 without a session.
- `npx playwright test e2e/display.spec.js --workers=1`: reproduced the missing line-picker failure before the fix; passed after the fix against both dev and production servers in `/tmp/production-login-check.DovCJk`.
- `npm run build`: exit 0 with the existing minimatch ESLint dependency error during linting.
- `npm run lint`: blocked by the same existing minimatch default-export error.
- `git diff --check`: passed.
- Browser tests mocked API responses; no production records were changed. Full unit tests were not repeated for this single endpoint correction.
