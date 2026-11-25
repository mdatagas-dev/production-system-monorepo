# Timestamps and Soft Delete

Date: 2026-11-17

## Summary
- Added `created_at`/`updated_at` to `line`, `model`, `uph`, `users` (previously had no timestamp columns at all) and `updated_at` to `bomlist`, `recordscan`, `rework_data`, `registscan` (which already had a `timestamps` column acting as created_at).
- Added `deleted_at` (soft delete) to every table with a DELETE endpoint: `bomlist`, `line`, `model`, `pin`, `registscan`, `uph`, `users`. `repair` and `recordscan`/`rework_data` were left out: `repair` has no DELETE endpoint, and `recordscan`/`rework_data` continue to hard-delete via `rdps.js` (production/rework scan records are append-only history, not master data), unchanged in this pass.
- Converted every DELETE endpoint on the 7 soft-deleted tables from `prisma.<table>.delete()` to `prisma.<table>.update({ data: { deleted_at: new Date() } })`.
- All list/read endpoints for those 7 tables now filter `deleted_at: null` and order by `created_at` (or `timestamps`/`date` where that was already the created-at equivalent) descending — latest first, per request. `model`'s list previously sorted alphabetically (`orderBy: { model: "asc" }`, kept that way intentionally to avoid page reflow); changed to `created_at: "desc"` per explicit confirmation.
- Uniqueness/validation checks that look up master data (line name, model+unit_type+product, username, pin date, model/line existence for uph and registscan, bomlist model lookup for registscan/bomlist creation and editing) now also filter `deleted_at: null`, so a soft-deleted row no longer blocks re-creating the same name/value and is never treated as a valid foreign reference.
- Login (`login.js`) and PIN comparison/reset-password/update lookups now exclude soft-deleted users so a deactivated account can no longer sign in or be targeted by those endpoints.

## Affected Areas
- `prisma/schema.prisma`, new migration `prisma/migrations/20261117080653_add_timestamps_and_soft_delete/`.
- `src/routes/users.js`, `src/routes/line.js`, `src/routes/model.js`, `src/routes/pin.js`, `src/routes/uph.js`, `src/routes/bomlist.js`, `src/routes/rgscan.js` (registscan), `src/routes/login.js`.
- `src/routes/rdps.js` — `/scan` and `/history` registration/BOM lookups now exclude soft-deleted `registscan`/`bomlist` rows; aggregate/report endpoints (`/total-po-scan`, `/export-scan-history`, `/dashboard`) were left as-is (grouped reporting queries, not entity lists, out of scope).
- `test/baseline.test.js` — updated the assertion that previously pinned `registscan.delete({ where: { id } }` as the expected code shape; now expects `registscan.update({ where: { id, deleted_at: null } }`, matching the soft-delete conversion.

## Verification
- `npm run check`: exit 0 (syntax check on all routes + `prisma validate`).
- `npm test`: 20 passed, 0 failed, 2 skipped (unchanged from baseline before this change).
- `npx prisma migrate dev --create-only` then reviewed the generated SQL (purely additive `ADD COLUMN` statements, no data loss); applied via `npx prisma migrate deploy` to the local database; `npx prisma migrate status` confirms all 15 migrations applied; `npx prisma generate` regenerated the client.
- Manual end-to-end check against the local database: created a `line` row, soft-deleted it via the new update-based delete, confirmed it disappeared from the `deleted_at: null` list query, confirmed the uniqueness check treats its name as free again, then hard-removed the test row to leave no residue.
- Spot-checked `findMany`/`count` queries with the new `where`/`orderBy` shape against the live local database for `bomlist`, `line`, `model`, `uph`, `pin`, `registscan` — all returned successfully.

## Notes
- Existing rows in `line`, `model`, `uph`, `users` all received the same `created_at` backfill value (migration apply time) since there was no prior timestamp to backfill from; ordering among pre-existing rows is therefore arbitrary until they are next updated, but all newly created rows from now on sort correctly by actual creation time.
- The frontend (`fe-production-v2`) needed no changes: it only reads `result?.error`/`result?.message` from these endpoints, and those response shapes are unchanged by the soft-delete conversion.
- `recordscan`/`rework_data` (production scan records) still hard-delete through `rdps.js` and were intentionally excluded from soft-delete scope as confirmed with the user — they are append-only scan history, not master/operational data with a DELETE-and-undo workflow.
