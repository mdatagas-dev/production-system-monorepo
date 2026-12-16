# Model-master weight checks

Each model-master row controls weighing with `use_scale`, `weight_min_kg`, and `weight_max_kg`. Any model/unit type can enable it, including models with no unit type. Existing models default to scale off. There is no environment switch or hardcoded product restriction.

## Deployment

1. Apply the committed migration with `npx prisma migrate deploy` and regenerate the client with `npx prisma generate`. No migration is applied automatically by this change.
2. Deploy both backend and frontend. Required migrations: `20261029100000_add_weight_check` and `20261031000000_model_weight_settings`.
3. In model master, edit the intended model/unit row, enable **Gunakan timbangan sebelum scan SN**, enter minimum/maximum kg, save. Reload the operator page.
4. Test on the selected workstation. Limits are inclusive, 0–15 kg with up to four decimal places; both limits are required when enabled. Samples must be less than **2000 ms** old when the weight locks. Confirmations expire after 60 seconds.

Enabling a model applies to **all its registrations/stations**, including rework. Existing upload clients cannot bypass the gate: `/rdps/post` requires weight evidence for enabled models too. Disable weighing through model master and reload clients; saved audits are retained. Changing limits invalidates outstanding confirmations. No model is enabled automatically; for the earlier AN05CDG / IDU example, configure 0.1–0.3 kg explicitly.

Registration model name (case-insensitive) and exact unit type must identify one master row. Missing or duplicate matches block summary/scan/check requests rather than silently disabling weighing. Repair these master-data issues before rollout. Models with scale off retain the normal scan flow.

Model create/edit APIs accept boolean `use_scale` or form strings `"true"`/`"false"`, plus numeric or numeric-string limits. Omitted settings are preserved on edit. Disabled rows may retain their limits; send `null` or `""` to clear them.

## Workflow

Place the item and wait for 3/3. The browser takes the first new frame at least 200 ms after the previous sample and keeps up to ten. Three positive samples within inclusive limits in the last two seconds qualify, even with intervening misses. ST and US both count. The third qualifying frame locks the weight without averaging. Submit uses that snapshot even after later fluctuations. Readings at or below 10% of the minimum, a frame gap of two seconds, serial errors, disconnects, hiding the page, successful saves and item changes invalidate the lock. Unload between items.

Deploy both clients and server together and refresh open tabs. Both POST endpoints require the same measurement snapshot for a PASS. The latest qualifying frame supplies `{raw, age_ms}`, with an additional `previous` array of the two preceding qualifying frames (oldest first), each with raw and age_ms relative to the lock instant. The browser independently verifies live data continuity before submitting. The server validates spacing, ages and limits.

`POST /rdps/weight-check` accepts `{id_regist, request_id, measurement}`. UUID request_id identifies retries of the same snapshot.

`POST /rdps/post` requires `{weight_check_id, measurement}`. The backend checks the operator, registration/model/unit/station/spec, PASS, expiry and matching selected weight. Scan creation and one-time audit consumption share a transaction. Retrying the same check and scan fields returns the already-created scan. Audited scans cannot be edited or deleted through the existing endpoints.

## Observed protocol

T-BOSS TBS-15CC, RS232 adapter, Windows Chrome. Verified settings: 9600 baud, 8 data bits, no parity, 1 stop bit, no flow control. Continuous output approximately 16 frames/sec. Byte chunks can split anywhere.

Observed CRLF-delimited frames:

```text
ST,NT,+ 0.4620kg\r\n
US,NT,+ 0.4615kg\r\n
ST,NT,- 0.0015kg\r\n
US,NT,- 0.0020kg\r\n
```

ST/US track stable/unstable; NT is net. Resolution 0.0005 kg, capacity 15 kg. Unknown units, gross/status/error formats, malformed frames and overflow are rejected. Manufacturer protocol/pinout and device-error captures are still unavailable; this is capture-derived evidence, not manufacturer certification.

## Boundaries

Browser-provided raw frames, ages and adapter identity are **not authenticated hardware evidence**. Server validation cannot prove physical freshness, tare changes or that a different same-weight item was loaded. The browser does not enforce unloading before a new cycle. Subline identifies the logical station; no physical scale asset identity is provisioned yet. Calibration and final freshness approval remain plant responsibilities. No manual entry or override.

## Checks

Backend: `node --test test/weight-check.test.js`. Optional disposable migrated DB integration: `WEIGHT_TEST_DATABASE_URL=postgresql://... node --test test/weight-check.test.js`.

Frontend: `node --test test/scale-parser.test.mjs test/serial-session.test.mjs`.

Workstation acceptance with configured 0.1–0.3 kg limits: 0.0995 kg and 0.3005 kg remain locked; 0.1000 kg and 0.3000 kg pass. Test three US readings followed by an out-of-range reading. Stale/unplugged/hidden states block scan. Confirm out-of-range attempts have no SN, same request retries do not duplicate, one passing check cannot save two items, and each new cycle starts with an empty buffer. Verify a different model with scale off needs no weight check.
