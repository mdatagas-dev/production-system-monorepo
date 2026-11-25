import test from "node:test";
import assert from "node:assert/strict";
import { groupRepairs } from "../src/lib/repair.mjs";

test("groups repair records by model and batch without losing records", () => {
  const rows = [
    { id: "1", model: "A", batch: "1" },
    { id: "2", model: "A", batch: "1" },
    { id: "3", model: "B", batch: "1" },
    { id: "4", model: "A", batch: "2" },
    { id: "5", model: null, batch: null },
  ];
  const groups = groupRepairs(rows);
  assert.equal(groups.length, 4);
  assert.deepEqual(groups[0].records.map((row) => row.id), ["1", "2"]);
  assert.equal(groups[3].records[0].id, "5");
});
