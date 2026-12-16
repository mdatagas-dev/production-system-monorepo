# Wind-tolerant weight sampling

Date: 2026-12-16

## Summary
- WeightGate counts three in-range serial samples in two seconds and submits the most recent qualifying raw frame plus the two prior qualifying frames.
- The serial hook delivers decoded frames and reset events. The scan page and bilingual counter explain the new requirement.

## Verification
- Frontend npm test passed 135 tests. npm run lint and npm run build passed.
- npm run test:e2e -- scale-reconnect.spec.js passed in Chromium with simulated US frames against the production build. No separate dev server or manual mobile check was used.
- From the repository root, node --test backend/test/weight-check.test.js passed three tests and skipped database integration without a test database.
- Physical wind and unloading behavior remain unverified without workstation equipment.

## Notes
- Update frontend and backend together. See backend/docs/weight-trial.md for the measurement contract. Nonpositive readings clear the buffer.
