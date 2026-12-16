# Lock the first qualifying weight

Date: 2026-12-16

## Summary
- WeightGate retains the first qualifying triple while positive load readings continue. Frame ages describe the lock instant. A two-second interruption or load at or below 10% of the minimum invalidates the lock.
- The card separates live weight and saved weight. Unload fully between items.

## Verification
- npm test passed 135 tests including a simulated minute of drift. npm run lint and npm run build passed.
- npm run test:e2e -- scale-reconnect.spec.js passed in Chromium with simulated drift and unload. No physical scale, manual mobile test or separate dev server was used.
- Deployed the frontend from a staged copy of da816bc with the updated weightGate.jsx. Login and API readiness returned HTTP 200 on port 3008. The active scan bundle contains the lock label. The server checkout remains at da816bc until the patch is committed and synced.
