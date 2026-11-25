const assert = require("node:assert/strict");
const test = require("node:test");
const { CATEGORIES, resolveUnitType } = require("../lib/input");

test("PORTABLE tersedia untuk AC, dinormalisasi, ditolak untuk Washing Machine", () => {
  assert(CATEGORIES.AC.includes("PORTABLE"));
  assert.deepEqual(resolveUnitType("ac", " portable "), { unitType: "PORTABLE" });
  assert(resolveUnitType("WASHING MACHINE", "PORTABLE").error);
  assert.deepEqual(resolveUnitType("WASHING MACHINE", ""), { unitType: null });
  assert(resolveUnitType("AC", "UNKNOWN").error);
});
