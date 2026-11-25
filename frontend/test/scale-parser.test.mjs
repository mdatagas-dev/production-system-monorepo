import assert from "node:assert/strict";
import { test } from "node:test";
import { createScaleDecoder, parseScaleFrame, scaleReadingState } from "../src/lib/scale-parser.mjs";

test("captured frames survive every split and byte-by-byte input", () => {
  const bytes = new TextEncoder().encode("ST,NT,+ 0.4620kg\r\nUS,NT,+ 0.4615kg\r\nST,NT,- 0.0015kg\r\nUS,NT,- 0.0020kg\r\n");
  for (let split = 0; split <= bytes.length; split++) {
    const readings = [];
    const decode = createScaleDecoder((r) => readings.push(r), assert.fail);
    decode(bytes.slice(0, split), 100);
    decode(bytes.slice(split), 100);
    assert.deepEqual(readings.map((r) => [r.value, r.stable]), [[0.462, true], [0.4615, false], [-0.0015, true], [-0.002, false]]);
  }
  const readings = [];
  const decode = createScaleDecoder((r) => readings.push(r), assert.fail);
  for (const byte of bytes) decode([byte], 100);
  assert.equal(readings.length, 4);
});

test("reject unverified frames; recover from noise and overflow; expire readings", () => {
  for (const raw of ["ST,GS,+ 0.4620kg", "ST,NT,+ 0.4620g", "ST,NT,+ 0.4621kg", "ST,NT,+ 15.0005kg", "ST,NT,- 15.0005kg", "ST,NT,+ NaNkg", "OL,NT,+ 0.0000kg", "\xf8ST,NT,+ 0.0000kg"]) assert.throws(() => parseScaleFrame(raw, 100));
  const readings = [], errors = [];
  const decode = createScaleDecoder((r) => readings.push(r), (e) => errors.push(e));
  decode(new TextEncoder().encode("\xf8ST,NT,+ 0.0000kg\r\n" + "x".repeat(1000) + "\r\nST,NT,+ 0.2060kg\r\nUS"), 100);
  assert.equal(errors.length, 2);
  assert.equal(readings.length, 1);
  assert.equal(readings[0].value, 0.206);
  assert.equal(scaleReadingState(readings[0], true, 1101, 1000), "Stale");
  assert.equal(scaleReadingState(readings[0], false, 100, 1000), "Disconnected");
  assert.equal(scaleReadingState(readings[0], true, 100, 1000), "Stable");
  assert.equal(scaleReadingState(readings[0], true, 1100, 1000), "Stable");
  assert.equal(scaleReadingState(null, true, 100, 1000), "Waiting for valid frame");
  assert.equal(scaleReadingState(parseScaleFrame("US,NT,- 0.0020kg", 100), true, 100, 1000), "Unstable");
  assert.equal(parseScaleFrame("ST,NT,+ 15.0000kg", 100).value, 15);
  assert.equal(Object.is(parseScaleFrame("ST,NT,- 0.0000kg", 100).value, -0), false);
});
