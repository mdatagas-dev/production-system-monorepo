# Scale Connection Release Notes

Date: 2026-11-24

## Summary
- Publish the in-app `v2.2.0` release card in Indonesian and English for the new automatic scale reconnection capability.
- Document the initial port selection, saved browser permission, fresh weight requirement, unplug/replug recovery, and manual disconnect behavior.
- Record Chrome support for reconnect across refresh, the verified Zen/Firefox permission limitation, and driver installation on operator computers.
- Record HTTPS and trusted IP-certificate requirements for production LAN access, preserving the localhost development exception. These are deployment requirements, not a claim that HTTPS has already been configured.
- Preserve previous release cards and mark only `v2.2.0` as latest.

## Affected Areas
- `src/lib/changelog.js` and `e2e/release-logs.spec.js`.

## Verification
- `node --test test/changelog.test.mjs`: 5 passed; release schema, ordering, and latest marker remain valid.
- `npm run build` in `/tmp/production-login-check.DovCJk`: exit 0, with the existing minimatch ESLint dependency error during its lint stage.
- `npm run lint`: blocked by the existing `The requested module 'minimatch' does not provide an export named 'default'` error.
- `npx playwright test e2e/release-logs.spec.js --workers=1` against the isolated production build: 2 passed, checking the new release content and preserved history in both languages.
- `git diff --check`: passed.
- Full application tests and an additional development server were not run because this change only updates release content and its existing browser assertions.

## Notes
- Browser limitations and HTTPS requirements were verified during the preceding connection investigation: [Mozilla issue 2010938](https://bugzilla.mozilla.org/show_bug.cgi?id=2010938#c3), [Web Serial standard](https://serial.spec.whatwg.org/), and [Secure Contexts](https://www.w3.org/TR/secure-contexts/).
- No server, certificate, dependency, or device settings were changed for this release-log update.
