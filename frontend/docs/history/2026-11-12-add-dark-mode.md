# Add Dark Mode Support

Date: 2026-11-12

## Summary
- Activated Material Design 3 dark theme tokens and color roles in `src/app/globals.css`.
- Enabled automatic system dark mode detection via `@media (prefers-color-scheme: dark)` and manual overrides via `[data-theme="dark"]` and `[data-theme="light"]`.
- Added manual theme toggle button (Sun/Moon icons) with `localStorage` persistence in `src/components/layout/Header.jsx`.
- Added inline head script in `src/app/layout.js` to initialize theme before first paint, preventing white flash (FOUC) while avoiding React hydration mismatches with `suppressHydrationWarning`.
- Added automated design token contrast and completeness tests for dark theme in `test/design-tokens.test.mjs`.

## Affected Areas
- `src/app/globals.css` — Activated dark theme MD3 roles, DaisyUI dark mappings, and `color-scheme` controls.
- `src/app/layout.js` — Removed legacy hardcoded `data-theme="corporate"`, added zero-FOUC theme initialization script and `suppressHydrationWarning`.
- `src/components/layout/Header.jsx` — Added theme toggle button with Sun/Moon icons, state management, and `localStorage` persistence.
- `DESIGN.md` — Updated migration status to reflect dark theme activation.
- `test/design-tokens.test.mjs` — Added test assertions for dark mode token completeness, WCAG AA contrast (>= 4.5:1), and outline contrast (>= 3:1).

## Verification
- `npm test` — 86 tests passed (including 4 new dark token contrast/role tests), 0 failures.
- `npm run build` — Clean production build completed successfully.
- Manual verification of contrast ratios for dark mode pairings via WCAG AA algorithm.
