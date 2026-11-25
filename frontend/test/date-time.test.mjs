import assert from "node:assert/strict";
import test from "node:test";

import { formatJakartaDateTime } from "../src/lib/dateTime.js";

test("formats Jakarta wall-clock timestamp", () => {
  assert.equal(formatJakartaDateTime("2026-11-10 14:30:00"), "10 Nov 2026, 14.30");
});

test("converts ISO UTC to WIB", () => {
  assert.equal(formatJakartaDateTime("2026-11-10T07:30:00Z"), "10 Nov 2026, 14.30");
});

test("returns dash for empty or invalid", () => {
  assert.equal(formatJakartaDateTime(null), "-");
  assert.equal(formatJakartaDateTime("bukan tanggal"), "-");
});
