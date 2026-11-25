# Uniform Page Container

Date: 2026-11-10

## Summary
- Every page in the main shell now uses one wrapper (`PageContainer`) for spacing, gap, and title, so page layouts match.
- `MainLayout` `<main>` is the only source of page padding (`p-4 md:p-6`); the duplicate inner `p-6` wrapper was removed.
- Per-page `p-*`, `max-w-*`, `mx-auto`, `h-full`, `min-h-screen`, `w-[100vw]` wrappers and local `<h1>`/`<h2>` titles were replaced.

## Affected Areas
- New: `src/components/layout/PageContainer.jsx` (props `title`, `actions`, `fill`), exported from `src/components/layout/index.js`.
- Changed: `src/components/layout/MainLayout.jsx`.
- Migrated pages: bomlist, modeltv, registscan, auth/dashboard (list, create, edit, detail), uph, line, pin/create, dashboard, dashboard/datascan, scanprod/history (`scanprod` root keeps its own full-height layout, guarded by an existing test), upload/production, tools/serial-debug, datatable-preview.
- Untouched: `/auth/login`, `/display` (render outside the shell).
- `DESIGN.md`: added "Page Shell" rule.
- Test: `test/page-container.test.mjs`.

## Verification
- `node --test test/page-container.test.mjs`: 3 pass.
- `node --test test/`: 5 failures both before and after the change (pre-existing, unrelated).
- `npm run build`: succeeds.
- `npm run lint`: fails with `The requested module 'minimatch' does not provide an export named 'default'`; same failure on the unmodified tree.
- Not run: manual visual check in `npm run dev`.

## Notes
- Upload and serial-debug pages are now full width (previously `max-w-5xl` / `max-w-4xl`), per the chosen full-width decision.
- `/dashboard` and `/scanprod` use percentage/fixed heights; check them visually.
