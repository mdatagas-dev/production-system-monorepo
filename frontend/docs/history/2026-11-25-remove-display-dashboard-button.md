# Remove Main Dashboard Button From Display Page

Date: 2026-11-25

## Summary
- Removed the "Dasbor Utama" navigation button (`Link` to `/dashboard`) from the public header on the `/display` page (`src/app/display/page.jsx`).
- Cleaned up the unused `ArrowLeft` icon import from `lucide-react`.

## Affected Areas
- `src/app/display/page.jsx`: Removed "Dasbor Utama" link and unused icon import.

## Verification
- `npm test`: 127 passed, 0 failed.
- `npm run build`: Succeeded without errors.
