# Andon tower — scanner workstation

Arduino Nano uses the supplied ANDON READY v1.0 firmware: USB serial, 115200 baud, newline-delimited commands. No backend, database, or Python bridge changes are needed.

## Connect

1. Plug Arduino into the Windows scanner PC. Close Arduino Serial Monitor or other programs using that COM port.
2. Open the scanning page over **HTTPS** (or localhost) using a browser exposing `navigator.serial`; current Chrome/Edge are recommended. Plain HTTP on a LAN IP is not a secure context. Unsupported browsers show an explanation instead of opening a port.
3. Click **Hubungkan Andon**, select the Arduino COM port, and wait for the handshake. Opening a Nano may reset it; the client allows 2 seconds before PING/STATUS. The device is connected only after verified replies.
4. Opening or refreshing the scan page in the same browser profile, or reconnecting USB while the page is open, automatically reconnects a verified Andon if exactly one authorized USB port matches its vendor and product IDs. Without a saved choice the page tries a single already-authorized 1a86:7523 adapter unless registered as the scale. This USB ID is shared by other adapters. Manual disconnect disables automatic selection until a new manual connection. If multiple adapters share those IDs, select the port manually. A lit tower alone does not confirm an active browser connection.
5. If weighing is enabled, connect the scale separately with **Hubungkan timbangan**. Its saved port is independent of the Andon selection.

## Behavior

| Event | Command / indication |
|---|---|
| Connected, ready | RUN: yellow |
| Backend confirms a saved scan | PASS: green for 1000 ms, then RUN: yellow |
| Required/length validation during input | No new alarm |
| Save fails carton, BOM or weight checks, or backend rejects the save (4xx) | FAIL: red + buzzer |
| Error dialog OK | Red and buzzer remain active until confirmed PASS |
| Next scan starts / form edited | No command; red stays |
| Next successful save | PASS, then RUN; clears red |
| Save response lost, malformed, or server error | Outcome unknown: check scan history before retrying. No PASS/FAIL; preserve red if latched, otherwise return to yellow |
| Manual disconnect / in-app page exit | Best-effort OFF, release serial port |

Green duration is `GREEN_MS` in `src/lib/andon.mjs`. New results cancel older pending yellow timers. Commands are serialized; replies must arrive within 1500 ms. PING or a latched FAIL runs every 3 seconds. A missing reply, unplug, device restart, or write error ends the connection and shows an error; reconnect explicitly. Old scan results are never replayed. STATUS preserves a still-latched FAIL on reconnect; Nano power/reset can itself clear hardware state.

The Andon is optional: a disconnected tower does not prevent scanning or change a saved scan result. Bulk uploads and history edits do not control it.

## Limits and commissioning

- While FAIL is active the page repeats FAIL every 3 seconds to renew the firmware’s 10-second buzzer timer. Closing the page or losing the connection stops renewal.
- Supplied firmware has `LINK_TIMEOUT_MS = 0`: a browser/PC crash, forced tab close, sleep, or failed OFF write can leave a stale lamp. Browser cleanup is not guaranteed on tab/process exit. For automatic all-off on link loss, plant staff can enable a firmware timeout (e.g. 15000 ms); test with Windows power settings and browser background timer throttling before rollout. This change does not flash or alter firmware.
- Keep a single scanning tab in control of each tower. The OS normally excludes a second serial owner.
- Verify relay polarity and pin mapping (D4 red, D5 yellow, D6 green, D7 buzzer). Mains wiring requires a qualified installer, rated relays, fusing, enclosure and isolation. This is an indicator, not a safety interlock.

## Checks

Run `node --test test/*.test.mjs`. Controller tests use simulated serial streams and clock, not physical relays.

Windows acceptance: connect correct Arduino and scale ports; scan OK (green 1 second → yellow); reject duplicate/carton/BOM/native invalid input (red); dismiss dialog (red, buzzer still on); wait beyond 1 second (still red); scan OK (green → yellow). Reject a scan during the previous green pulse and confirm no old timer clears red. Test failed save/unknown outcome, USB unplug, reconnect, wrong-port choice, page exit, and PC/browser crash behavior with the selected watchdog policy.
