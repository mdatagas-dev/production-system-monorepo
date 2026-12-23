# ODU Refrigerant Line

Date: 2026-12-23

## Summary
- Add `LINE ODU REFRIGERANT` to the idempotent master line seed and duplicate/missed-station checks.
- Keep registration create/edit consistent with other lines: barcode sample fields remain available under the existing model/unit visibility rules and remain optional.
- Scan forms and Excel templates follow populated registration samples. Filling only SN produces an SN-only scan form; filling additional samples enables their scan inputs.

## Affected Areas
- Backend: `prisma/seed.js`, `src/routes/rdps.js`, API and deployment documentation, registration regression test.
- Frontend: `e2e/registscan-crud.spec.js`; existing registration and scan components provide the requested behavior without a line-specific override.

## Verification
- `node --test backend/test/scan-validation.test.js backend/test/refrigerant-registration.test.js`: passed, 4 tests. Stubbed Prisma methods verify create/edit preserves additional samples and accepts SN-only or motor-only configurations without database access.
- Frontend checks ran in `/tmp/refrigerant-check.7sISJB/frontend`, an isolated copy with copied dependencies and no environment files.
- `node --test test/scan-template.test.mjs test/scan-validation.test.mjs test/pcb-field-visibility.test.mjs`: passed, 22 tests.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3999 npm run lint`: passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3999 npm run build`: passed.
- `npx playwright test --config=playwright.refrigerant.config.mjs e2e/registscan-crud.spec.js --grep 'refrigerant line' --workers=1`: passed, 3 Chromium tests at 390, 768, and 1440px. Checks cover visible optional registration fields, saving SN only, and scan inputs changing from SN only to SN plus motor according to populated samples. The temporary config corrects the server readiness URL to `/studio/auth/login` and disables server reuse.
- `git diff --check`: passed.
- Development-server startup and a mobile scan smoke check were performed during the initial implementation. After the clarification, the final behavior was verified against the rebuilt production server; dedicated manual visual review and database-backed scanning were not run.

## Notes
- Run `npm run seed` from `backend` against the intended deployment database to add the new master line. No database changes, commits, or deployments were performed.
- Backend `BEST_PRACTICE.md`, `DESIGN.md`, and `docs/references/` are absent; existing implementation patterns were used.
