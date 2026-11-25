# System & Release Changelog Module

Date: 2026-11-13

## Summary
- Added System & Release Logs (Changelog) module to track version history, new architecture milestones, feature releases, and security patches.
- Integrated bilingual support (ID/EN) through `useLanguage` context and Material Design 3 UI styling.
- Registered `/changelog` route in the navigation sidebar with `Sparkles` icon, available to all departments.

## Affected Areas
- `src/lib/changelog.js`: Static changelog dataset, SemVer version constant (`v1.2.0`), categories (`feature`, `improvement`, `system`, `security`), and bilingual summaries/descriptions.
- `src/components/changelog/ChangelogView.jsx`: Clean timeline list without outer container nesting (cards rendered directly in page flow) and rounded pill badges with category icons (`Sparkles`, `ShieldAlert`, `Cpu`, `PlusCircle`, `ArrowUpCircle`).
- `src/app/changelog/page.jsx`: Page route wrapped with `PageContainer` titled `Log Rilis` and passing `CurrentVersionBadge` into `actions`.
- `src/lib/i18n.mjs`: Added `sidebar.changelog` and `changelog` dictionary in both `id` and `en`.
- `src/components/layout/PageContainer.jsx`: Added title resolution mapping for `"Log Rilis": "sidebar.changelog"`.
- `src/components/layout/Sidebar.jsx`: Registered `changelog` in `menuItems` and mapped `Sparkles` icon in `iconMap`.
- `src/components/sidebar.jsx`: Registered `changelog` in legacy sidebar menu.
- `test/changelog.test.mjs`: Unit tests for SemVer validation, release ordering, and schema integrity.
- `test/i18n.test.mjs`: Added assertions for changelog dictionary and sidebar translation keys.

## Verification
- `npm test`: 95 tests passed across 14 test suites (0 failures).
- `npm run build`: Production build succeeded compiling 31 static and dynamic routes including `/changelog`.
