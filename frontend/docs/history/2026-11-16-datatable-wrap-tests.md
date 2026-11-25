# DataTable Wrapping Regression Tests

Date: 2026-11-16

## Summary
- Added a rendered-component regression test for horizontal overflow, default 320px cell limits, per-column width overrides, and long text wrapping without truncation.
- Checks retain the complete text, including an uninterrupted 255-character SN.

## Verification
- `node --test test/datatable.test.mjs`: 18 passed.
- `npm test`: 97 passed.
- These assertions verify rendered markup and styling hooks; visual browser layout was not tested.
