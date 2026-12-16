# Registration-driven barcode fields

Date: 2026-12-16

## Summary
- FormRecord, the scan summary, Excel template and import use the populated registration samples, including the optional unit SN. The first active field receives focus. An empty configuration blocks submission.
- The API checks configured lengths and duplicate components. Scans without SN keep a null serial number. Weight checks remain linked by scan ID. Packing cannot match a unit against a station that does not collect its SN.

## Verification
- npm test passed 136 tests. npm run lint and npm run build passed in an isolated local copy.
- npm run test:e2e -- scan-template.spec.js import-modal.spec.js scanprod.spec.js scale-reconnect.spec.js --workers=2 passed 10 tests after correcting the language fixture and the component-only import workbook.
- node --test test/*.test.js passed 47 backend tests with all three integration database variables pointing at disposable PostgreSQL. The optional SN migration was applied to local development after testing. No production changes or physical hardware tests.
