# Model Detail as Modal

Date: 2026-11-18

## Summary

- The Model detail now opens as a modal from the table's Detail button instead
  of navigating to a separate `/master/models/[id]` page. The detail page route
  was removed.

## Affected Areas

- `src/components/btn/btnDetail.jsx` — optional `onClick` prop. With `url` it
  still renders a Next.js `Link`; with only `onClick` it renders a plain
  `<button>` (existing bomlist/registscan call sites unchanged).
- `src/app/master/models/ModelClient.jsx` — `BtnDetail` now opens a confirm-style
  `<dialog>` with the row's image preview plus **every field in the data**
  (brand, model, product, unit type, PK, use scale, min/max weight,
  and any other key the API returns). Metadata is excluded via `isDetailMeta`:
  `index` (table row number), `id`, `linkimage` (already shown as the image
  preview above), `timestamps`, and every `*_at` key
  (created_at, updated_at, deleted_at). Field order follows `DETAIL_ORDER`,
  unknown keys fall back to a label derived from the key. Values render as:
  `-` for null/empty, Ya/Tidak (Yes/No) for booleans, JSON for objects,
  `badgeClass` badges for product/unit type. Row data comes straight from the
  table, no extra fetch.
- Removed `src/app/master/models/[id]/page.jsx` (route gone).
- `test/page-container.test.mjs` — dropped `master/models/[id]` from the
  PageContainer/BtnBack page list.
- e2e: `e2e/model-crud.spec.js` and `e2e/live-crud.spec.js` (model test) now
  click `getByRole("button", { name: "Detail" })`, assert the open dialog
  contains the model name, close it, then delete from the row. BOM/registscan
  detail links in the same specs are untouched (those pages still exist).
- Docs: `docs/references/input.md` (detail note), `docs/references/button.md`
  (`BtnDetail` props + onClick note, href example), `docs/references/datatable.md`
  (page list refreshed to current routes).

## Verification

- `npm test` — 106/106 pass.
- `npm run build` — compiles successfully; `/master/models/[id]` no longer
  generated, list/create/edit routes intact.
- e2e not run (per request); specs kept consistent but not executed.

## Notes

- No dependency or API contract changes; no redirect needed since the detail
  page was never linked outside the table button.
