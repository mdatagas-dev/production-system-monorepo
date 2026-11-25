# Readable Date/Time Format

Date: 2026-11-10

## Summary
- `formatJakartaDateTime` now returns `10 Nov 2026, 14.30` (id-ID, WIB) instead of the raw `YYYY-MM-DD HH:mm:ss` string.
- Removed the raw-timestamp passthrough and the duplicated regex in the parser; one shared `Intl.DateTimeFormat` instance.

## Affected Areas
- `src/lib/dateTime.js`
- `test/date-time.test.mjs` (new)
- `src/app/pin/create/page.jsx`: replaced inline `new Date(value).toLocaleString(...)` with `formatJakartaDateTime`.
- Consumers (unchanged code, new output): `bomlist`, `bomlist/[id]`, `registscan`, `registscan/[id]`, `scanprod/history`.
- Intentionally left alone: `src/app/display/page.jsx` (live clock and CSV date, custom formats) and `src/app/tools/serial-debug/page.jsx` (ISO debug log/filename).

## Verification
- `node --test test/date-time.test.mjs`: 3 passed.
- `npm run lint`: fails with `The requested module 'minimatch' does not provide an export named 'default'`; tooling issue, not caused by this change.
- `npm run build`, `npm run dev`, manual UI check: not run.

## Notes
- Seconds are no longer shown. Add `second: "2-digit"` to the formatter if needed.
