# Local Production Display Demo Data

Date: 2026-11-24

## Summary
- Add and execute `node prisma/seed-display-demo.js` for the local display database.
- Create three separate visible demo lines: LINE IDU DEMO, LINE ODU DEMO, and LINE WM DEMO, each with a DEMO model, UPH target, registration and hourly scan records for the current WIB shift.
- Use deterministic order markers per date/type/shift to skip existing demo registrations when rerun. Existing production lines, model settings, accounts, and scan records are not modified.
- Refuse non-loopback database hosts. Invalidate only the affected dashboard cache keys after insertion.

## Verification
- `node --check prisma/seed-display-demo.js`: passed.
- First seed run created 282 IDU, 377 ODU and 195 WM scan records for 2026-11-24 shift 1, with hourly UPH targets of 60, 80 and 40 respectively.
- Second seed run skipped all three registrations and returned unchanged counts, confirming no duplicates.
- Live GET `/rdps/dashboard?keyword=LINE%20{IDU,ODU,WM}%20DEMO` checks returned HTTP 200 with matching models, targets, totals and hourly buckets.
- Live browser check opened `/studio/display`, found all three demo line cards and opened the populated IDU monitor.
- `git diff --check`: passed.

## Notes
- The seed inserts real demo rows into the configured local database, clearly labeled DEMO. These rows also appear in local scanning lists and aggregate dashboards.
- Dashboard visibility follows current WIB dates/shifts. Rerun the seed for another date or shift; it does not simulate a continuous live scan feed.
- No schema migrations or production deployment changes were made.
