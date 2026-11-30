# Legacy Database Import

Date: 2026-11-30

## Summary
- Added a transactional local-only importer with role mapping, the approved test
  account exclusion, exact shared-field validation, and historical weight mapping.
- Added nullable historical audit/evidence columns and an `is_legacy` weight flag.
  Constraints retain complete evidence requirements for newly recorded weights.
- Restored the November 30 server backup into `legacy_migration_20261130` and
  committed a verified import into `migration_rehearsal_20261130` locally.
- Imported 12 users, 18 lines, 56 models, 58 UPH rows, 69 BOM rows, 600 registrations,
  76,022 scans, 596 rework rows, 19 PIN rows, and 929 historical weights.
- On request, populated all 12 local user full names from their usernames with
  each word capitalized, preserved login usernames, and recorded the update time.
  The importer now applies the same name transformation on future imports.
- Backed up local `gas_production_system`, applied the schema migration, and then
  replaced all dummy application data with the verified legacy import after the
  owner explicitly authorized replacement. Dummy repair and weight rows were removed.

## Affected Areas
- `prisma/schema.prisma` and `20261130000000_allow_legacy_import`.
- `scripts/import-legacy.js`, importer tests, and the schema baseline assertion.
- `docs/legacy-import.md` describes execution, mapping, and recovery.

## Verification
- Applied all 16 Prisma migrations to a fresh local rehearsal database.
- Full-data dry run passed and left zero scans after rollback.
- Committed the rehearsal import with all mapped source fields and weights compared.
- No orphaned scan/registration/user links or duplicate model/unit masters found
  in the source backup.
- Backend test suite with the legacy database constraint test enabled: 27 passed,
  0 failed, 2 existing opt-in integration tests skipped.
- `npm run check`, `npx prisma generate`, and importer syntax validation passed.
- Prisma successfully read imported users, masters, registrations, scans, rework,
  and historical weight rows, including nullable historical fields.
- Final local destination import committed with the same verified counts as the
  rehearsal. Read-only post-commit checks confirmed no scan, rework, or user
  orphans, no invalid historical weight evidence, no skipped test account, and
  an empty repair table.
- Verified all 12 updated local full names after writing them. Targeted importer
  tests after the name change: 3 passed, 1 opt-in database test skipped; importer
  syntax and diff whitespace checks passed.

## Notes
- Production server data has not been changed. The import uses the downloaded
  backup snapshot, not subsequent server writes.
- Raw database archives and credentials are not stored in the repository.
- The original pre-schema target backup is
  `~/Developer/gas/database-backups/gas_production_system-before-schema-2026-11-30T01-40-14-466Z.dump`.
- The immediate pre-replacement target backup is
  `~/Developer/gas/database-backups/gas_production_system-before-import-2026-11-30T01-43-53-267Z.dump`.
- Following the owner's instruction, no subsequent server database access is
  permitted; all further work must use local databases and existing backups.
