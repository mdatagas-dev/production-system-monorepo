import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildMonthGrid,
  daysInMonth,
  firstWeekdayIndex,
  formatDisplayDate,
  parseISODate,
  shiftMonth,
  todayISO,
  toISODate,
} from "../src/lib/calendar.mjs";

test("parses valid ISO dates and rejects impossible ones", () => {
  assert.deepEqual(parseISODate("2026-11-09"), { year: 2026, month: 10, day: 9 });
  assert.deepEqual(parseISODate("2024-02-29"), { year: 2024, month: 1, day: 29 });

  // Days that do not exist must not silently roll over into the next month.
  assert.equal(parseISODate("2026-02-31"), null);
  assert.equal(parseISODate("2025-02-29"), null);
  assert.equal(parseISODate("2026-04-31"), null);
  assert.equal(parseISODate("2026-13-01"), null);
  assert.equal(parseISODate("2026-00-10"), null);
  assert.equal(parseISODate("2026-11-00"), null);
  assert.equal(parseISODate("09/11/2026"), null);
  assert.equal(parseISODate(""), null);
  assert.equal(parseISODate(null), null);
});

test("formats parts back to ISO with zero padding", () => {
  assert.equal(toISODate(2026, 0, 1), "2026-01-01");
  assert.equal(toISODate(2026, 10, 9), "2026-11-09");
  assert.equal(toISODate(2026, 11, 31), "2026-12-31");
});

test("ISO round-trips through parse and format", () => {
  for (const iso of ["2026-01-01", "2024-02-29", "2026-11-09", "2026-12-31"]) {
    const parts = parseISODate(iso);
    assert.equal(toISODate(parts.year, parts.month, parts.day), iso);
  }
});

test("counts days per month including leap years", () => {
  assert.equal(daysInMonth(2026, 0), 31);
  assert.equal(daysInMonth(2026, 1), 28);
  assert.equal(daysInMonth(2024, 1), 29);
  assert.equal(daysInMonth(2000, 1), 29);
  assert.equal(daysInMonth(1900, 1), 28);
  assert.equal(daysInMonth(2026, 3), 30);
});

test("first weekday is Monday-indexed", () => {
  // 2026-11-01 is a Sunday, which is index 6 when the week starts on Monday.
  assert.equal(firstWeekdayIndex(2026, 10), 6);
  // 2026-06-01 is a Monday.
  assert.equal(firstWeekdayIndex(2026, 5), 0);
});

test("month grid pads to whole weeks and keeps every day exactly once", () => {
  const grid = buildMonthGrid(2026, 10);
  assert.equal(grid.length % 7, 0);

  const days = grid.filter((cell) => cell !== null);
  assert.deepEqual(days, Array.from({ length: 30 }, (_, i) => i + 1));
  assert.equal(grid.slice(0, 6).every((cell) => cell === null), true);
  assert.equal(grid[6], 1);

  // February 2026 starts on a Sunday and has 28 days.
  const feb = buildMonthGrid(2026, 1);
  assert.equal(feb.length % 7, 0);
  assert.equal(feb.filter((c) => c !== null).length, 28);
});

test("shifting months rolls the year over in both directions", () => {
  assert.deepEqual(shiftMonth(2026, 10, 1), { year: 2026, month: 11 });
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
  assert.deepEqual(shiftMonth(2026, 0, -13), { year: 2024, month: 11 });
  assert.deepEqual(shiftMonth(2026, 5, 12), { year: 2027, month: 5 });
});

test("display formatting is Indonesian and safe on bad input", () => {
  assert.equal(formatDisplayDate("2026-11-09"), "9 November 2026");
  assert.equal(formatDisplayDate("2026-01-01"), "1 Januari 2026");
  assert.equal(formatDisplayDate("bukan tanggal"), "");
  assert.equal(formatDisplayDate(""), "");
});

test("today resolves in the factory timezone, not the host timezone", () => {
  // 2026-11-09T18:30Z is already 2026-11-10 in Jakarta (UTC+7).
  const instant = new Date("2026-11-09T18:30:00Z");
  assert.equal(todayISO("Asia/Jakarta", instant), "2026-11-10");
  assert.equal(todayISO("UTC", instant), "2026-11-09");
  assert.match(todayISO(), /^\d{4}-\d{2}-\d{2}$/);
});
