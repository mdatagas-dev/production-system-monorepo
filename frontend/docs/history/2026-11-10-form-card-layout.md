# Form, Detail, and Scan Pages: Card Layout and Header Actions

Date: 2026-11-10

## Summary
- Form, detail, and record-scan pages now follow the same layout: page title (top-left) and primary header action such as `BtnBack` or `Export` (top-right) in `PageContainer`; content wrapped in a card (`bg-surface-container-low`, 28px radius, 24px padding); page-level submit/edit/delete buttons right-aligned below the card.
- New shared `FormCard` owns the `<form>`, card, and right-aligned Save button for standard create/edit forms.
- Inline single-row forms (`formLine`, `formPin`, `formUph`) are also wrapped in a card; their submit button stays inline on the same row.

## Affected Areas
- `src/components/common/FormCard.jsx` (new)
- Multi-field forms using `FormCard`: `src/components/form/formModel.jsx`, `formUser.jsx`, `formBomlist.jsx`, `formRegisScan.jsx`.
- Record scan form and page: `src/components/form/formRecord.jsx` (full-width form, fields in card, submit button below right-aligned) and `src/app/scanprod/page.jsx` (wrapped in `PageContainer` with title "Record Scan" and `BtnBack` to `/registscan`; summary bar converted from dark-blue `#050350` banner to a `bg-surface-container-low rounded-[28px]` card).
- Inline forms wrapped in card: `src/components/form/formLine.jsx`, `formPin.jsx`, `formUph.jsx`.
- Create/edit pages (title + `BtnBack` in `PageContainer`): `modeltv/create`, `modeltv/edit/[id]`, `bomlist/create`, `bomlist/edit/[id]`, `auth/dashboard/create`, `auth/dashboard/edit/[id]`, `registscan/create`, `registscan/edit/[id]`, `scanprod`, `scanprod/history/[id]`.
- Detail pages (title + `BtnBack` in `PageContainer`, content in card, Edit/Delete below card right-aligned): `modeltv/[id]`, `bomlist/[id]` (also removed stray "Detail Page Bomlist" text), `auth/dashboard/[id]` (also removed `<hr />` dividers), `registscan/[id]` (replaced `bg-gray-300` summary banner with `bg-surface-container rounded-[16px] p-4`).
- Other pages aligned to `PageContainer`: `scanprod/history/HistoryClient.jsx` (title "History Scan", Export and `BtnBack` to `/registscan` in `actions`), `dashboard/datascan/page.jsx` (moved inline `<h3>Record Data Scan</h3>` to `PageContainer title`), `upload/production/page.jsx` (added `BtnBack` to `/scanprod` in `actions`).
- `test/page-container.test.mjs`, `test/andon-scan.test.mjs`: extended to cover `/scanprod`, detail pages, `scanprod/history/[id]`, and `formRecord`.

## Verification
- `node --test test/page-container.test.mjs test/andon-scan.test.mjs`: 12 passed, 0 failed.
- Full `node --test test/` suite: 5 pre-existing failures (andon, weight-gate, serial-scale, serial-session), verified via `git stash` to fail identically before this change.
- `npx next build`: succeeded.
- `npx prettier --write` run on all touched files.
- `npm run lint` (pre-existing `minimatch` export error) and manual browser/viewport verification: not run.

## Notes
- Left untouched: `/display` (standalone TV display) and `/dashboard` (chart/subline tabs). `src/app/scanprod/[id]/page.jsx` is an existing 0-byte file and was not modified.
