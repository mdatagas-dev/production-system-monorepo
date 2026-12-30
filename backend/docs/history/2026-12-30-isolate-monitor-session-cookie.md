# Isolate Monitor Session Cookie

Date: 2026-12-30

## Summary
- Support `SESSION_COOKIE_NAME` in login, logout, authentication, and public monitoring session detection. Default to the existing `session_id` name for compatibility.
- Configure only the dedicated port 3011 backend with `gas_3011_session`. Browser cookies are shared across ports, while the new backend has a separate session cache. Another application's cookie must not block anonymous UPH reads or be overwritten by this instance.
- Keep the existing backend and port 3008 unchanged.

## Affected Areas
- `src/routes/login.js`
- `middlewares/auth.js`
- `test/session-cookie.test.js`

## Verification
- `node --test backend/test/session-cookie.test.js` from repository root: failed with the original fixed cookie name, then passed after the change.
- `DATABASE_URL=postgresql://uph_test:uph_test@127.0.0.1:1/uph_test REDIS_URL=redis://127.0.0.1:1 npm test` from backend: 41 passed, 3 opt-in integration tests skipped. No live database used.
- The regression exercises login cookie attributes, authenticated access with another app's cookie present, rejection of the default cookie as this instance's session, public monitor access, and logout cookie expiration.
