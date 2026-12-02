# Legacy database import

The importer reads a local restore of the legacy PostgreSQL backup. It never
connects to the production server. The source remains read-only. Source Prisma
migration history is not imported into the new application.

## Mapping

- Preserve IDs, password hashes, production timestamps, NULLs, and shared columns.
- Leave new audit columns NULL for historical rows. Populate `users.fullname`
  from the trimmed username, lowercasing it and capitalizing each word's first letter.
- Store `roleuser` separately as `superuser` or `user`, matching the original
  backend contract. Map `admin` to `superuser`. Convert department-valued roles
  (`ENG`, `IT`, `ppc`, `QC`) to `user` and place their previous effective role in
  `departement`; this takes precedence over an unrelated old department value.
  Existing `user` accounts keep their department and its effective access.
- Skip only username `test` with role `user` and department `test`, and abort if
  this account has registrations. Reject any other unrecognized role.
- Omit `registscan.use_scale`; the new application follows the model setting.
- Move non-NULL scan/rework `measured_kg` to `weight_check`, linked by the original
  scan ID and SN. Derive operator, model, unit, and station from its registration.
  Convert the known scan timestamp from Jakarta wall time to an instant for
  `weight_check.created_at`; leave it NULL when unavailable.
- Set `weight_check.is_legacy=true`. Unknown scale, revision, limits, raw frame,
  and verdict remain NULL. Do not create weight rows for scans without a weight.
  Historical rows cannot be used as new PASS confirmations. SQL constraints
  continue to require complete evidence for new measurements.
- `repair` has no source table and is empty in a full replacement import.

## Execution

Apply the current Prisma migrations to the destination first. Set
`LEGACY_DATABASE_URL` to the local restored source and `DATABASE_URL` to the
local destination using environment variables. Do not commit credentials.

```sh
npx prisma migrate deploy
npx prisma generate
node scripts/import-legacy.js
node scripts/import-legacy.js --commit
```

The default is a transaction that validates the entire import and rolls back.
The destination must be empty. A nonempty database is rejected unless `--replace`
is explicitly supplied. Replacement truncates all application tables, including
`repair`, inside the import transaction. Obtain the owner's decision before
replacing existing data. Merge behavior is not implemented.

```sh
node scripts/import-legacy.js --replace --commit
```

The replacement CLI first creates a custom-format target backup under
`~/Developer/gas/database-backups/` with file permissions `0600`, and checks its
archive listing. It then locks destination tables, imports, compares all shared
field values and all weight records, and commits only on success. Any failure
rolls back the destination transaction. The old server is never modified.

For recovery, restore the pre-import/pre-schema backup into a separate local
database, verify it, then explicitly switch the application connection. The
source backup and its local restore also remain available for another import.
Reverting the nullable schema requires removing or archiving imported historical
rows first; no automatic destructive schema rollback is provided.

## Verification

```sh
npm test
npm run check
```

Set `LEGACY_IMPORT_TEST_DATABASE_URL` to a migrated disposable database containing
historical weights to run the database constraint test. It rolls back its writes.
Separate existing application integration tests use their own opt-in environment
variables and should only run against disposable databases.
