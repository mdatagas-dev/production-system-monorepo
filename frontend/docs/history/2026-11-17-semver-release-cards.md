# Semantic Versioning for Release Cards

Date: 2026-11-17

## Summary
- Replace the proposed consolidated v1.3.0 entry with distinct release cards: v1.3.0 for compatible production features, v2.0.0 for incompatible account contracts, v2.0.1 for header synchronization, and v2.1.0 for PIN validity.
- Use the actual release-log preparation date for these newly documented increments; preserve previously published v1.2.0 and older entries.
- Document major/minor/patch rules and bilingual upgrade notes in BEST_PRACTICE.md. Current app version is v2.1.0.
- Supersedes the version grouping described in `2026-11-17-release-logs-v1-3-0.md`.

## Verification
- `node --test test/changelog.test.mjs`: 5 passed, including unique versions and descending semantic/date order.
- `npm run build`: exit 0 with the existing minimatch ESLint export error.
- `npx playwright test e2e/release-logs.spec.js --workers=1`: 2 passed for bilingual release history and retained cards.
- `git diff --check`: passed.
