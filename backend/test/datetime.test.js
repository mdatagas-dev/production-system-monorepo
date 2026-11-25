const assert = require("node:assert/strict");
const test = require("node:test");
const {
  serializeWibTimestamps,
  formatStoredJakartaTimestamp,
  toJakartaTimestamp,
  wibDate,
} = require("../lib/datetime");

test("formats timestamps and calendar dates in WIB", () => {
  const instant = new Date("2026-09-14T17:00:00.123Z");

  assert.equal(toJakartaTimestamp(instant), "2026-09-15 00:00:00");
  assert.equal(
    formatStoredJakartaTimestamp(new Date("2026-09-15T00:00:00.123Z")),
    "2026-09-15 00:00:00",
  );
  assert.equal(wibDate(instant), "2026-09-15");
  assert.deepEqual(
    serializeWibTimestamps({
      timestamps: new Date("2026-09-15T00:00:00.123Z"),
      nested: [{ timestamps: new Date("2026-09-15T00:00:00.123Z") }],
    }),
    {
      timestamps: "2026-09-15 00:00:00",
      nested: [{ timestamps: "2026-09-15 00:00:00" }],
    },
  );
});

test("preserves stored Jakarta wall-clock timestamps", () => {
  assert.equal(
    formatStoredJakartaTimestamp(new Date("2026-09-16T07:11:36.000Z")),
    "2026-09-16 07:11:36",
  );
});
