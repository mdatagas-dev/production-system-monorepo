# Remember Scale Connection After Refresh

Date: 2026-11-24

## Summary
- Remember the explicitly selected USB scale after a successful connection and automatically reopen an already-authorized matching port after refresh or remount.
- Store only USB vendor/product IDs in the browser's `gas.scalePort` preference. Restore only an unambiguous match; never infer a scale from the first authorized port or open Andon as a fallback.
- Manual Disconnect clears the preference and pauses automatic recovery. Unplug/replug recovery, retry backoff, stream cleanup, and fresh-frame requirements remain in place.
- Keep serial debug manual. Storage or permission-enumeration failures do not interrupt an existing connection.

## Affected Areas
- `src/hooks/use-serial-scale.js`.
- `test/serial-scale.test.mjs`, `e2e/scale-reconnect.spec.js`, and README connection guidance.

## Verification
- Before implementation, `node --test test/serial-scale.test.mjs` reproduced three failures in refresh/reconnect scenarios.
- After implementation, `node --test test/serial-scale.test.mjs test/serial-session.test.mjs`: 13 passed. Covers refresh, missing/ambiguous permissions, unidentified ports, blocked storage, manual disconnect, Andon separation, unplug/replug, retry backoff, and cleanup.
- `npm test` in the isolated copy: 124 passed.
- `npm run dev -- -p 3005` and `npx playwright test e2e/scale-reconnect.spec.js --workers=1`: 1 passed. The browser test selects once, refreshes twice, receives fresh weight frames without a new chooser, leaves Andon unopened, and verifies manual disconnect persists after refresh.
- `npm run build` in the isolated copy: exit 0, with the previously documented minimatch ESLint dependency error during its lint stage.
- `npm run lint`: blocked by the same existing `The requested module 'minimatch' does not provide an export named 'default'` error.
- `npx playwright test e2e/scale-reconnect.spec.js e2e/login.spec.js --workers=1` against the production build: 10 passed.
- `git diff --check`: passed.

## Notes
- Refresh closes the old page's connection and automatically opens a new session; the connection is not uninterrupted across document replacement.
- Select the scale once after this update to establish the saved preference. Browser permission and site storage must remain available for the same application origin.
- Web Serial exposes USB vendor/product IDs rather than a unique serial number. Multiple authorized adapters sharing those IDs, or ports without USB IDs, require manual selection. A previously saved ambiguous choice is cleared when selected again.
- Tests used simulated serial ports and mocked scan API responses. The connected physical scale was not opened or disturbed during verification.
- Verification used `/tmp/production-login-check.DovCJk` to avoid changing the existing development server's build output. No dependencies, backend routes, or deployment configuration were changed.
- Reference: [Chrome Web Serial documentation](https://developer.chrome.com/docs/capabilities/serial/) for authorized ports through `getPorts()` and USB identity through `getInfo()`.

## Follow-up: Zen Permission Persistence
- The operator reported that reconnect still failed in their real browser. Inspected the actual Zen browser at `http://localhost:3000` rather than relying on simulated Chromium permissions.
- Live diagnostics returned `secure: true`, a saved scale preference of `{"usbVendorId":1659,"usbProductId":9123}`, and `ports: []` in a new same-origin document. The macOS Prolific port still existed and was not held open by another process.
- Mozilla [issue 2010938, comment 3](https://bugzilla.mozilla.org/show_bug.cgi?id=2010938#c3) confirms that Firefox intentionally does not remember serial-port permissions across reload. The issue was resolved as invalid, not fixed.
- The prior Chromium simulation verifies reconnect when browser permission survives; it does not establish permission persistence in Zen/Firefox. Use Chrome desktop for the requested automatic reconnect. Zen requires an explicit port selection again after refresh.
- Updated README with this verified browser limitation. No application permission bypass or additional device software was introduced.
- Follow-up verification: live browser diagnostic output, macOS serial-port inspection, Mozilla's primary issue report, and `git diff --check`. Application code did not change in this follow-up, so automated tests were not repeated.
