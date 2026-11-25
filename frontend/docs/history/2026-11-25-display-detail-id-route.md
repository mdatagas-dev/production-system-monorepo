# Display Detail ID Route

Date: 2026-11-25

## Summary
- Line picker links now open `/display/{id}` using the master line ID.
- Resolve the ID to the current line name before requesting RDPS data; report missing or hidden lines.
- Extend public middleware routing and the anonymous fullscreen layout to display detail paths.
- Keep existing query-based URLs working and document proxy forwarding for detail paths.

## Affected Areas
- `src/app/display/page.jsx` and `src/app/display/[id]/page.jsx`
- `src/middleware.js` and `src/app/auth/clientlayout/page.jsx`
- `e2e/display.spec.js` and `README.md`

## Verification
- `npm run build`: passed in an isolated temporary frontend copy; existing minimatch lint dependency error remains in build output.
- `npx playwright test e2e/display.spec.js --workers=1`: 4 passed against the isolated production build, covering ID navigation, anonymous detail rendering, unknown IDs, and legacy redirects.
- `npm run lint`: blocked by existing minimatch default-export dependency error.
- Initial browser test in the workspace was blocked by conflicting `.next` output; repeated successfully in an isolated temporary copy.
- `git diff --check`: passed.

## Notes
- External proxies must forward `/display/*` as well as `/display`.
- No dependencies, backend contracts, or deployment settings changed.
