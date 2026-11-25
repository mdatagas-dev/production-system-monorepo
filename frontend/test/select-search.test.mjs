import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { filterSelectOptions } from "../src/lib/selectSearch.mjs";

const options = [
  { value: "ac", label: "AC" },
  { value: "idu", label: "IDU (Indoor Unit)" },
  { value: "odu", label: "ODU (Outdoor Unit)" },
  { value: "wm", label: "Washing Machine" },
];

describe("filterSelectOptions", () => {
  it("returns every option for an empty query", () => {
    assert.equal(filterSelectOptions(options, ""), options);
    assert.equal(filterSelectOptions(options, "   "), options);
    assert.equal(filterSelectOptions(options, undefined), options);
  });

  it("matches case-insensitively", () => {
    assert.deepEqual(
      filterSelectOptions(options, "idu").map((option) => option.value),
      ["idu"],
    );
    assert.deepEqual(
      filterSelectOptions(options, "IDU").map((option) => option.value),
      ["idu"],
    );
  });

  it("matches a substring anywhere in the label", () => {
    assert.deepEqual(
      filterSelectOptions(options, "outdoor").map((option) => option.value),
      ["odu"],
    );
    assert.deepEqual(
      filterSelectOptions(options, "machine").map((option) => option.value),
      ["wm"],
    );
  });

  it("trims surrounding whitespace in the query", () => {
    assert.deepEqual(
      filterSelectOptions(options, "  washing  ").map((option) => option.value),
      ["wm"],
    );
  });

  it("returns an empty array when nothing matches", () => {
    assert.deepEqual(filterSelectOptions(options, "zzz"), []);
  });

  it("treats a missing label as an empty string", () => {
    assert.deepEqual(filterSelectOptions([{ value: "x" }], "x"), []);
    assert.deepEqual(filterSelectOptions([{ value: "x" }], "y"), []);
  });
});
