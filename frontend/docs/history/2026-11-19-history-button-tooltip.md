# Fix Missing Tooltip on Icon-Only History Button

Date: 2026-11-19

## Summary
- The icon-only History action button in the Scanning list showed no tooltip (and had no accessible name) because its JSX children were an array: the label expression plus a `<span className="sr-only">` sibling. `Button` derives both `tooltip` and `aria-label` only when `typeof children === "string"`, so the array form silently disabled both.
- Removed the redundant `sr-only` span so the button keeps a single string child (`lang === "en" ? "History" : "Riwayat"`). The span could never render anyway: icon-only buttons drop children from the visual content, so it was dead markup while still breaking the string check.

## Affected Areas
- `src/app/manage/scannings/RegistScanClient.jsx` — History action button in the action column.
- `test/page-container.test.mjs` — assertion updated from the old `> Riwayat <` span pattern to require the button to close right after its single expression child, documenting why an extra sibling regresses the tooltip.

## Verification
- `npm test` — 113 passed, 0 failed.
- `npm run build` — succeeded.
- Browser check against `npx next start -p 3005` with a mocked `/api/registscan` list: hovering the History icon button renders `[role="tooltip"]` with text "Riwayat", and the button exposes `aria-label="Riwayat"`; screenshot reviewed.
- `npm run lint` — not usable: pre-existing environment error `The requested module 'minimatch' does not provide an export named 'default'`, unrelated to this change.
- E2E (`npm run test:e2e`) — not run by request.

## Notes
- Other icon-only buttons were audited: the Scan button and the datascans Export button use a single string/expression child, and repairs buttons set `aria-label` explicitly, so they were unaffected.
