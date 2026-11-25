# Release Logs v1.3.0

Date: 2026-11-17

## Summary
- Publish a bilingual v1.3.0 entry in the in-app release history and update the current version badge.
- Review all 12 frontend commits after `dda8726` (the last release-log update), through `f9834a2`, plus current PIN validity/input-limit changes. Consult the corresponding history entries and companion backend changes for accuracy.
- Cover Repair, production monitoring, navigation/table improvements, role-based menus, full names, account reset/default password flows, header refresh, expired sessions and PIN status/validation.
- Preserve all prior releases and move the latest marker from v1.2.0 to v1.3.0.

## Affected Areas
- `src/lib/changelog.js`
- `e2e/release-logs.spec.js`

## Verification
- `node --test test/changelog.test.mjs`: 4 passed.
- `npm run build`: exit 0; existing minimatch ESLint export error remains.
- `npx playwright test e2e/release-logs.spec.js --workers=1`: 2 passed; verifies the new release, retained prior release and bilingual content.
- `git diff --check`: passed.

## Notes
- The new entry includes pending PIN changes in this workspace. No commit, push or deployment performed.
