import test from "node:test";
import assert from "node:assert/strict";
import { buildState } from "../src/lib/displayState.mjs";

const model = (name, counts) => ({
  model: name,
  suph: 40,
  total: counts.reduce((sum, [, count]) => sum + count, 0),
  uph: counts.map(([time, record]) => ({ time, record: String(record) })),
});
const stateAt = (time, data) => buildState({ data }, "LINE WM ASSY INPUT", new Date(time), null);

test("night output stays visible after midnight and current UPH uses the current hour", () => {
  const state = stateAt("2026-12-30T01:35:00+07:00", [model("WF105N1", [[23, 180], [24, 25], [1, 15]])]);
  assert.equal(state.currentShift, "Shift 2");
  assert.equal(state.shiftTotalOutput, 220);
  assert.equal(state.rows.find(row => row.start === "23:00").resultUPH, 180);
  assert.equal(state.rows.find(row => row.start === "00:00").resultUPH, 25);
  const current = state.rows.find(row => row.status === "current");
  assert.equal(current.start, "01:00");
  assert.equal(current.resultUPH, 15);
  assert.equal(current.achieveRate, 37.5);
  assert.equal(state.rows.find(row => row.start === "02:00").resultUPH, null);
  assert.equal(state.rows.reduce((sum, row) => sum + (row.resultUPH || 0), 0), 220);
});

test("active model falls back to the latest production hour across midnight", () => {
  const state = stateAt("2026-12-30T02:35:00+07:00", [
    model("OLD", [[23, 40]]), model("NEW", [[24, 10], [1, 20]]),
  ]);
  assert.equal(state.currentModel, "NEW");
  assert.equal(state.models[1].slotStart, "00:00");
  assert.equal(state.models[1].slotEnd, "01:00");
});

test("production day starts at 07:00 and midnight has exactly one current row", () => {
  for (const [time, current, previous, next] of [
    ["2026-12-30T00:00:00+07:00", "00:00", "23:00", "01:00"],
    ["2026-12-30T06:59:00+07:00", "06:00", "05:00", null],
    ["2026-12-30T07:00:00+07:00", "07:00", null, "08:00"],
    ["2026-12-30T16:00:00+07:00", "16:00", "15:00", "17:00"],
    ["2026-12-30T23:59:30+07:00", "23:00", "22:00", "00:00"],
  ]) {
    const state = stateAt(time, []);
    assert.equal(state.rows[0].start, "07:00");
    assert.equal(state.rows.at(-1).end, "07:00");
    assert.deepEqual(state.rows.filter(row => row.status === "current").map(row => row.start), [current]);
    if (previous) assert.equal(state.rows.find(row => row.start === previous).status, "past");
    if (next) assert.equal(state.rows.find(row => row.start === next).status, "future");
  }
});
