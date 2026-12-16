# Weighing per scan registration

Date: 2026-12-16

## Summary
- Moved the weighing toggle from the model form to registration creation and editing. Registration details show the saved state. Models supply the limits.
- Scan forms, Excel templates and backend submissions use the registered accessory sample on every line. Blank samples and a single dash disable this field.
- Added the registration flag migration and API validation. See backend/docs/weight-trial.md for rollout and default-off behavior.

## Verification
- Local disposable PostgreSQL with synthetic legacy data. Prisma generate and migrate deploy passed. With WEIGHT_TEST_DATABASE_URL, REWORK_TEST_DATABASE_URL and LEGACY_IMPORT_TEST_DATABASE_URL pointing to that database, node --test test/*.test.js passed 45 tests.
- In an isolated frontend copy, npm run lint and npm run build passed. npm test passed 135 tests.
- npm run test:e2e -- registscan-crud.spec.js scan-template.spec.js scale-reconnect.spec.js --workers=2 passed 13 tests after updating mocked user and history responses and isolating build output from a running development server.
- No manual hardware test or production rollout. The browser tests used simulated serial frames.
- Aligned both registration toggles on desktop and tablet, stacking them on phones. The isolated build passed. Temporary Playwright position checks at 1280, 820 and 390 pixels plus create and edit submission checks passed with npm run test:e2e -- registscan-crud.spec.js -g 'toggle alignment|creates a new|edits an existing' --workers=2.
- After the accessory correction, npm run test:e2e -- scan-template.spec.js --workers=2 passed all three browser tests. The full backend and frontend unit suites, lint and build passed again.
