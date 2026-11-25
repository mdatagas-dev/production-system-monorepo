# Scan History Edit Uses Modal Instead Of Page Navigation

Date: 2026-11-25

## Summary
- Edit form on the Scan History page (`/manage/scannings/history/[registId]`) now opens in a modal dialog directly instead of navigating to a separate page (`/manage/scannings/history/[registId]/[historyId]`).
- `src/components/form/formRecord.jsx` was enhanced to support modal dialogs via an optional `onCancel` prop, rendering side-by-side Cancel and Save buttons and disabling autofocus submission while in modal mode.
- Made field grid layout dynamic: on edit modal (`onCancel`), fixed to 1 row 1 input (`grid-cols-1`). On scan console, adjusts dynamically based on visible field count (`grid-cols-1` for 1 field, `sm:grid-cols-2` for 2 fields, `sm:grid-cols-2 lg:grid-cols-3` for 3+ fields).
- Standardized edit modal box styling in `src/app/manage/scannings/history/HistoryClient.jsx` to `modal-box rounded-[28px] overflow-visible`.
- `src/components/modal/pin.jsx` now accepts an optional `id` prop (defaulting to `"my_modal_6"`), avoiding element ID collisions when multiple dialogs exist on the same page.
- `src/app/manage/scannings/history/HistoryClient.jsx` gained `editDialogRef`, `pinRef`, state for `editTarget`/`editError`/`isEditing`, and a modal dialog containing `FormRecordScanPage` with supervisor PIN verification before sending the `PUT /rdps/edit/:id` request.
- Removed `src/app/manage/scannings/history/[registId]/[historyId]/page.jsx` and added a redirect rewrite in `next.config.mjs` from the old edit URL back to the history list page.

## Affected Areas
- `src/app/manage/scannings/history/HistoryClient.jsx`: Replaced page link navigation in `BtnEdit` with dialog modal trigger and inline edit submission flow with PIN authorization.
- `src/components/form/formRecord.jsx`: Added `onCancel` prop, dynamic responsive grid columns based on visible field count, and fallback length detection from existing data.
- `src/components/modal/pin.jsx`: Added support for custom `id` prop.
- `next.config.mjs`: Added redirect rule from `/manage/scannings/history/:registId/:historyId` to `/manage/scannings/history/:registId`.
- Removed: `src/app/manage/scannings/history/[registId]/[historyId]/page.jsx`.
- `test/page-container.test.mjs`: Updated test assertions to check dialog ref and removed deleted page route.
- `test/weight-gate.test.mjs`: Added test for dynamic grid column allocation based on visible field count.
- `e2e/scanprod-history.spec.js`: Updated edit test to verify the in-page modal dialog flow and PIN authorization without leaving `/manage/scannings/history/[registId]`.

## Verification
- `npm test`: 127 passed, 0 failed.
- `npm run build`: Succeeded; route `/manage/scannings/history/[registId]/[historyId]` removed from bundle output.
