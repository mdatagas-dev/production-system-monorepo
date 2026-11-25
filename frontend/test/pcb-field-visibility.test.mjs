import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { transformSync } from "next/dist/build/swc/index.js";

const require = createRequire(import.meta.url);
const { code } = transformSync(
  readFileSync(
    new URL("../src/components/form/formRegisScan.jsx", import.meta.url),
    "utf8",
  ),
  {
    filename: "formRegisScan.jsx",
    jsc: {
      parser: { syntax: "ecmascript", jsx: true },
      transform: { react: { runtime: "automatic" } },
    },
    module: { type: "commonjs" },
  },
);

const exports = {};
runInNewContext(code, {
  exports,
  require(id) {
    if (id === "react") return { useEffect() {}, useState: (v) => [v, () => {}] };
    // Modul lokal (alias @/ maupun path relatif seperti ../alert/error) cukup
    // distub — yang diuji hanya helper murni pcbFieldVisibility.
    if (id.startsWith("@/") || id.startsWith(".")) {
      return { __esModule: true, default: () => null };
    }
    return require(id);
  },
});

const { pcbFieldVisibility } = exports;

const visibility = ({ valModel = "", valUnitType = "" }) => ({
  // Spread memindahkan hasil ke realm object test ini; objek dari dalam VM
  // punya prototype realm berbeda sehingga deepStrictEqual gagal.
  ...pcbFieldVisibility({ valModel, valUnitType }),
});

test("IDU unit type shows only the PCB IDU field", () => {
  const v = visibility({ valModel: "AN05CDG", valUnitType: "IDU" });
  assert.deepEqual(v, { showPcbIdu: true, showPcbOdu: false, showPcbWm: false });
});

for (const unit of ["ODU", "CASSETTE", "PORTABLE"]) {
  test(`${unit} unit type shows only the PCB ODU / PORTABLE field`, () => {
    const v = visibility({ valModel: "AN05CDG", valUnitType: unit });
    assert.deepEqual(v, { showPcbIdu: false, showPcbOdu: true, showPcbWm: false });
  });
}

test("model without unit split (Washing Machine) shows only the PCB WM field", () => {
  const v = visibility({ valModel: "WM-10", valUnitType: "" });
  assert.deepEqual(v, { showPcbIdu: false, showPcbOdu: false, showPcbWm: true });
});

test("before a model is chosen all three PCB fields are shown", () => {
  assert.deepEqual(visibility({}), {
    showPcbIdu: true,
    showPcbOdu: true,
    showPcbWm: true,
  });
});

test("unrecognized unit type keeps all three PCB fields (no rule applies)", () => {
  const v = visibility({ valModel: "AN05CDG", valUnitType: "LAINNYA" });
  assert.deepEqual(v, {
    showPcbIdu: true,
    showPcbOdu: true,
    showPcbWm: true,
  });
});
