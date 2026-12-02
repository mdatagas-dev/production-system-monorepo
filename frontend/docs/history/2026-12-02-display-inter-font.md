# Display Inter Typography

Date: 2026-12-02

## Summary
- Applied the user-selected Inter font through next/font/google to display shift labels and totals, hourly output, and target values in the line picker, model chips, KPI cards, and hourly table.
- Preserved numeric alignment with tabular numerals and retained existing sizes and weights for monitor readability.
- Extended Inter to the line picker output count (including zero) and its inherited "unit shift" label.

## Affected Areas
- `src/app/display/page.jsx`, shared by the display index and detail routes.

## Verification
- `npm run lint`: passed without warnings or errors.
- `npm test`: passed all 127 tests.
- `npm run build`: failed in the Google font loader for `src/app/layout.js` with `Cannot read properties of null (reading '1')`.
- Browser verification was not completed because the build failed.
