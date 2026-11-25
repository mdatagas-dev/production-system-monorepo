# Synchronize Color Palette Tokens

Date: 2026-11-13

## Summary
- Synchronized design tokens in `DESIGN.md` and `src/app/globals.css` with the updated brand palette while retaining repo identity (`GAS PRODUCTION (AC)`).
- Configured light and dark theme variables in `globals.css` for primary, secondary, surface, borders, ink, and status roles.
- Updated `test/design-tokens.test.mjs` contrast and role assertions to match the new token specification.

## Affected Areas
- `DESIGN.md`: Updated color table, dark theme mapping, and MD3 shape scale documentation.
- `src/app/globals.css`: Declared brand color variables in `@theme`, `:root[data-theme="dark"]`, and DaisyUI theme mappings.
- `test/design-tokens.test.mjs`: Updated token validation suite and contrast thresholds.
- `src/components/common/BrandLogo.jsx`: Created vector brand mark component.
- `public/logo.svg`: Added master SVG brand mark asset.
- `src/components/layout/Sidebar.jsx`: Integrated logo and brand lockup in header.

## Verification
- `npm test`: 91/91 tests passed (including 13/13 design token tests).
- `npm run build`: 30/30 pages compiled and optimized successfully.
