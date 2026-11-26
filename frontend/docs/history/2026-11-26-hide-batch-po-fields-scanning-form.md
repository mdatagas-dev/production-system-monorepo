# Hide Batch and PO Number Fields in Scanning Form

Date: 2026-11-26

## Summary
- PO Number and Batch fields in the scanning creation form are now hidden from the UI
- Values are automatically populated from the selected BOM and submitted with the form
- Improves form UX by removing read-only display fields that users cannot interact with

## Affected Areas
- `frontend/src/components/form/formRegisScan.jsx` — lines 337-338: Changed from `<Input ... readOnly />` to `<input type="hidden" .../>`
- `frontend/e2e/registscan-crud.spec.js` — test assertions updated to verify hidden field attributes instead of readonly

## Verification
- Ran full e2e test suite: `npm run test:e2e -- registscan-crud.spec.js --project chromium`
- All 10 tests passed, including the BOM selection and hidden field value tests
- Build completed successfully: `npm run build`

## Notes
- Form still sends `order_number` and `po_number` as hidden inputs; API contract unchanged
- Hidden fields are populated dynamically from `selectedBom` state which derives from BOM selection
- No breaking changes to backend or API
