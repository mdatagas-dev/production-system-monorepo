# Adaptive Display Card Grid

Date: 2026-12-02

## Summary
- Match the display card grid to the number of visible lines in each IDU, ODU, or WM group.
- One line fills the row; two lines share it equally; three or more retain the existing three-column desktop grid.
- Keep a single column on mobile and at most two columns on tablets. Preserve line visibility and status behavior.

## Affected Areas
- `src/app/display/page.jsx`
- `e2e/display.spec.js`: verify desktop column counts for one, two, and three lines and single-column mobile layout.

## Verification
- `npm run lint` (frontend): passed.
- `npm run build` (frontend): passed.
- `npm run test:e2e -- display.spec.js` (frontend): all 5 tests passed, including responsive layout checks. The initial attempt required a production build; rerun passed after building.
- `git diff --check`: passed.
