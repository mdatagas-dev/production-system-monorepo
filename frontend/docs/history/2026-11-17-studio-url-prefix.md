# Studio URL Prefix

Date: 2026-11-17

## Summary
- Replace the frontend base path `/scan-ac` with `/studio` for all application routes.
- Update explicit login/logout redirects, production API proxy URL, loading images, scan feedback audio, Playwright server readiness URL and existing test navigation paths.
- Add operational URL guidance to README. Historical documents retain the original URLs to preserve their context.

## Affected Areas
- `next.config.mjs`, `src/lib/urlEndPoint.js`, authentication redirects, sidebar/header logout, connection loading and scan production assets.
- `playwright.config.mjs`, existing E2E navigation URLs and `e2e/studio-prefix.spec.js`.

## Verification
- `npm run build`: exit 0 with the existing minimatch ESLint error.
- `npm run lint`: blocked by the same minimatch dependency error.
- `npx playwright test e2e/studio-prefix.spec.js e2e/sidebar-menu-order.spec.js e2e/account-reset-password.spec.js --workers=1`: 6 passed. Covers prefixed links/assets, navigation, root redirect, old-prefix 404 and bilingual account/menu behavior.
- `git diff --check`: passed.
- Search found no remaining old-prefix references in runtime source or Next/Playwright config.

## Notes
- Restart the dev server or rebuild/restart production to activate the new base path. No environment variables, external proxy configuration, backend routes or production deployment were changed.
