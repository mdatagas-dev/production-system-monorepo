# Larger Display Detail Typography

Date: 2026-12-30

## Summary
- Enlarge the selected line monitor's model name, clock, production summary values, labels, hourly table values, and progress bars for easier reading from a distance.
- Use responsive text sizes in rem-based Tailwind utilities: summary values grow from 4xl on mobile to 6xl on desktop and 7xl on large monitors; hourly numeric values grow from 3xl on mobile to 5xl on large monitors.
- Allow the header and toolbar to wrap on smaller screens, use two summary columns below desktop width, and keep horizontal table scrolling within its container.

- Increased the sizes again following user review: the model name and summary figures are now substantially larger, with larger table headings, time slots, numeric values, and progress bars. Summary icons appear only on large monitors to leave room for the figures.

## Affected Areas
- `src/app/display/page.jsx`: selected-line detail presentation and responsive layout.
- `e2e/display.spec.js`: readability and overflow coverage at 1920×1080, 1366×768, 768×1024, and 390×844, including five-digit totals, table access, and keyboard focus on export.

## Verification
- After the second size increase, repeated the isolated production build, all 8 display E2E tests, and all 3 display-state unit tests successfully. Repeated lint with both local API URL variables set; passed (the first isolated lint attempt lacked the required build URL variable). Inspected fresh production-build screenshots at 1920×1080, 1366×768, and 390×844.
- `npm run lint`: passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3001 NEXT_PUBLIC_API_BASE_URL_DEV=http://127.0.0.1:3001 npm run build`: passed, including a repeat in an isolated temporary frontend copy after an unrelated development process began using the workspace build directory.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3001 npx playwright test --config=/tmp/display-readable-playwright.config.mjs display.spec.js --workers=1`: 8 passed in the isolated copy with mocked API responses. The temporary configuration uses localhost port 3026 because port 3005 is occupied by another application. Initial server setup attempts failed due to a configuration filename mismatch, a hostname redirect loop, and a workspace build directory replaced by the separate development process; these were resolved before the successful run.
- `node --test test/display-state.test.mjs`: 3 passed.
- `NEXT_PUBLIC_API_BASE_URL_PRODUCTION=http://127.0.0.1:3001 NEXT_PUBLIC_API_BASE_URL_DEV=http://127.0.0.1:3001 npm run dev -- -p 3026 -H localhost`: started successfully in the isolated copy. Inspected screenshots at desktop, laptop, tablet, and mobile sizes using mocked data.
- `git diff --check`: passed.

## Notes
- Initially completed locally without deployment. Subsequently deployed to port 3008 after user authorization; see `2026-12-30-deploy-display-readability-3008.md`. No dependency changes, commit, or push.
