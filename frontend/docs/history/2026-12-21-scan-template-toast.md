# Scan Template Notifications Use Toasts

Date: 2026-12-21

## Summary
- Render template download messages, including completed plans, with the existing Toast component on the scan page.
- Preserve Indonesian and English messages, automatic dismissal, manual closing, and repeat notifications when the download is retried.
- Completed plans use an informational toast with a blue information icon, localized Info/Informasi title, and polite status announcement. Actual download/progress failures retain error toasts. The template helper identifies completed plans with `PLAN_COMPLETE` instead of matching translated text.

## Affected Areas
- `src/app/manage/scannings/scan/[id]/page.jsx`
- `e2e/scan-template.spec.js`
- `src/components/alert/toast.jsx`
- `src/lib/scanTemplate.mjs`
- `test/scan-template.test.mjs`

## Verification
- `npm test`: 150 passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3999 npm run lint`: passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3999 npm run build`: passed in an isolated frontend copy. The initial copy with symlinked dependencies failed during standalone tracing with EACCES; copying dependencies into the isolated directory resolved it.
- `npx playwright test e2e/scan-template.spec.js --config=playwright.toast.config.mjs --workers=2`: 6 passed against the isolated production server on port 3017 with mocked APIs. The temporary config points to that server and disables automatic server startup. Checks cover fixed-position toasts, manual and automatic dismissal, repeated identical messages, no downloads for completed plans, and successful template downloads/import previews in both languages.
- `git diff --check`: passed.
- A development server was not started; browser checks used the production build.
- Deployed via SSH to `sysadmin`, rebuilding only frontend and replacing it with `docker compose --env-file .env.docker up -d --no-deps --no-build --wait --wait-timeout 120 frontend`. Production build and health checks passed; login returned HTTP 200 and readiness reported PostgreSQL/Redis ok. All other container IDs were unchanged and healthy. No database migrations or deletions ran. Database backup, source patch, and previous image reference are retained in `/home/sysadmin/backups/gas-production/deploy-toast-info/`; rollback image is `localhost/gas-production-frontend:rollback-before-toast-info`. Deployment uses a source patch on base commit `b9732d5`; changes are not committed.
