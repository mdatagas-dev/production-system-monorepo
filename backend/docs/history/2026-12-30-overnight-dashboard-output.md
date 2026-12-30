# Overnight Dashboard Output

Date: 2026-12-30

## Summary
- During 00:00–06:59 WIB, select Shift 2 scans by their scan timestamps from yesterday at 16:00 until today before 07:00. Registration creation dates no longer discard scans after midnight.
- Apply the same scan window to the available-line query. Preserve the hourly API shape, including midnight labeled as time 24, and retain rework exclusion.
- Match selected line names consistently with the daytime query.

## Affected Areas
- `src/routes/rdps.js`
- `test/dashboard-midnight.test.js`

## Verification
- Confirmed the new regression tests failed against the original registration-date filters before applying the fix.
- `node --test frontend/test/display-state.test.mjs backend/test/dashboard-midnight.test.js` from the repository root: 6 passed.
- `DATABASE_URL=postgresql://uph_test:uph_test@127.0.0.1:1/uph_test REDIS_URL=redis://127.0.0.1:1 npm test` from backend: 40 passed, 3 existing opt-in integration tests skipped; no live database used.
- `node /tmp/uph-midnight-sql.cjs` from backend: executed the actual generated dashboard SQL against disposable in-memory PostgreSQL via installed PGlite. Counted 220 scans spanning 23:00, 00:00, and 01:00 under one previous-day registration; excluded older nights, pre-shift scans, scans at 07:00, rework, and other lines. Checked selected, lowercase, and unfiltered line queries.
- `node --check backend/src/routes/rdps.js` and `git diff --check` from the repository root: passed.

## Notes
- No database migration, production data replacement, commit, or push. After authorization, deployed the patched route in a separate backend for port 3011; the shared backend remains unchanged. See the frontend history entry `2026-12-30-deploy-uph-port-3011.md`.
- Backend `BEST_PRACTICE.md`, `DESIGN.md`, and `docs/references/` are absent; followed existing implementation and test conventions.
