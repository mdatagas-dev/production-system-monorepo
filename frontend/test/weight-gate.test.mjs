import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { transformSync } from "next/dist/build/swc/index.js";

const require = createRequire(import.meta.url);
function loadComponent(filename, mocks = {}) {
  const { code } = transformSync(readFileSync(new URL(`../src/components/form/${filename}`, import.meta.url), "utf8"), {
    filename,
    jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } } },
    module: { type: "commonjs" },
  });
  const exports = {};
  runInNewContext(code, {
    exports,
    document: { hidden: false },
    performance: mocks.performance || performance,
    crypto,
    require(id) {
      if (id === "@/lib/scanTemplate.mjs") return require("../src/lib/scanTemplate.mjs");
      if (id === "react-dom") return { createPortal: (children, target) => { target.children = children; return null; } };
      if (id === "@/components/connectionLoading") return () => null;
      if (id === "@/hooks/use-serial-scale") return { useSerialScale: (options) => Object.assign(mocks.scale || { status: "disconnected" }, options) };
      if (id === "@/lib/fetchWithAuth") return mocks.fetch || (() => assert.fail("Rendering must not submit a weight check"));
      if (id === "@/lib/urlEndPoint") return "";
      if (id === "lucide-react") return { Scale: () => null, Unplug: () => null, Check: () => null, Save: () => null };
      if (id === "@/components/common/Button") {
        return (props) => {
          const { isLoading, iconOnly, variant, size, icon, ...rest } = props;
          return createElement("button", {
            ...rest,
            "aria-pressed": props["aria-pressed"],
            "aria-busy": isLoading,
            disabled: props.disabled || isLoading,
            title: props.title,
            onClick: props.onClick,
          }, props.children || props.title);
        };
      }
      if (id === "@/components/common/Input") {
        return (props) => {
          const { label, ...rest } = props;
          return createElement("div", null,
            label && createElement("label", { className: "w-40 font-medium" }, label),
            createElement("input", { className: "input w-full", ...rest })
          );
        };
      }
      if (id === "@/components/btn/btnSave") {
        return ({ isLoading, ...props }) => createElement("button", { type: "submit", ...props }, "Simpan");
      }
      if (id.startsWith("@/")) return () => null;
      return require(id);
    },
  });
  return exports.default;
}

test("weight gate renders a big live-weight card with min, max and tolerance without a popup", () => {
  const connectionTarget = {};
  const html = renderToStaticMarkup(createElement(loadComponent("weightGate.jsx"), {
    registration: { id: 1, model: "AC TEST", unit_type: "IDU" },
    spec: { min: 9.5, max: 10.5, freshness_ms: 2000, unit: "kg" },
    gateRef: { current: null },
    cycle: 0,
    connectionTarget,
  }));
  // Bukan input lagi: hanya display angka besar.
  assert.doesNotMatch(html, /<input/);
  assert.match(html, /text-\[2\.5rem\]/);
  assert.match(html, /Menunggu timbangan/);
  // Min, max, tolerance (turunan (max - min) / 2), dan berat saat ini tampil sebagai chip.
  for (const value of ["9.5 kg", "10.5 kg", "0.5 kg"]) {
    assert.ok(html.includes(value), `missing limit ${value}`);
  }
  assert.match(html, /Berat saat ini/);
  assert.match(html, /—/);
  assert.doesNotMatch(html, /<dialog|aria-haspopup/);
  assert.doesNotMatch(html, /Konfirmasi berat/);
  const button = renderToStaticMarkup(connectionTarget.children);
  assert.match(button, /Hubungkan timbangan/);
  assert.match(button, /aria-pressed="false"/);
});

test("scale button reports connection state and busy states", () => {
  for (const status of ["disconnected", "connecting", "reconnecting", "reading", "error"]) {
    const target = {};
    renderToStaticMarkup(createElement(loadComponent("weightGate.jsx", { scale: { status } }), {
      registration: { id: 1 }, spec: { min: 1, max: 3 }, gateRef: {}, cycle: 0, connectionTarget: target,
    }));
    const button = renderToStaticMarkup(target.children);
    const busy = status === "connecting";
    if (status === "reconnecting") assert.doesNotMatch(button, /disabled/);
    assert.equal(button.includes('aria-busy="true"'), busy);
    assert.equal(button.includes('aria-pressed="true"'), status === "reading");
  }
});

test("weight card explains an open port without a valid frame and surfaces serial errors", () => {
  // Port terbuka tapi belum ada frame: bedakan dari "belum tersambung".
  const waiting = renderToStaticMarkup(createElement(loadComponent("weightGate.jsx", {
    scale: { status: "reading" },
  }), {
    registration: { id: 1 }, spec: { min: 1, max: 3, freshness_ms: 2000 }, gateRef: {}, cycle: 0,
  }));
  assert.match(waiting, /Menunggu data timbangan/);
  assert.match(waiting, /belum ada data berat valid/);
  assert.doesNotMatch(waiting, /role="alert"/);

  // Frame gagal parse: error tampil sebagai alert, bukan hilang tanpa jejak.
  const broken = renderToStaticMarkup(createElement(loadComponent("weightGate.jsx", {
    scale: { status: "reading", frameError: "Unknown or malformed scale frame" },
  }), {
    registration: { id: 1 }, spec: { min: 1, max: 3, freshness_ms: 2000 }, gateRef: {}, cycle: 0,
  }));
  assert.match(broken, /role="alert"/);
  assert.match(broken, /Unknown or malformed scale frame/);
  assert.match(broken, /text-danger-ink/);
});

test("Submit snapshots three spaced, nonconsecutive samples and retries the same check", async () => {
  const requests = [], gateRef = {};
  const scale = { status: "reading", getReading: () => scale.reading };
  const start = 1000;
  let now = start;
  function send(ms, value) {
    now = start + ms;
    scale.reading = { raw: `US,NT,+ ${value.toFixed(4)}kg`, value, receivedAt: start + ms };
    scale.onReading(scale.reading);
  }
  const WeightGate = loadComponent("weightGate.jsx", {
    scale, performance: { now: () => now },
    fetch: async (_url, options) => {
      const request = JSON.parse(options.body);
      requests.push(request);
      if (requests.length === 1) throw new Error("Network interrupted");
      send(61500, 5);
      return { data: { id: request.request_id, verdict: "PASS", measured_kg: 2.5, created_at: new Date().toISOString() } };
    },
  });
  const html = renderToStaticMarkup(createElement(WeightGate, {
    registration: { id: "registration" },
    spec: { min: 1, max: 3, freshness_ms: 2000 }, gateRef, cycle: 0,
  }));
  assert.match(html, /Sampel valid 0\/3/);
  assert.equal(await gateRef.current.measurement(), null);
  send(-2200, 4);
  await assert.rejects(gateRef.current.measurement(), /luar batas/);
  send(-2100, 2);
  send(0, 1);
  send(100, 2);
  send(200, 4);
  send(400, 3);
  assert.equal(await gateRef.current.measurement(), null);
  assert.equal(requests.length, 0);
  send(600, 4);
  send(800, 2.5);
  for (let ms = 1000; ms <= 61000; ms += 200) send(ms, 4);
  await assert.rejects(gateRef.current.measurement(), /belum diketahui/);
  const result = await gateRef.current.measurement();
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(result.measurement.raw, "US,NT,+ 2.5000kg");
  assert.equal((await gateRef.current.measurement()).weight_check_id, result.weight_check_id);
  assert.equal(requests.length, 2);
  assert.equal(result.measurement.previous[0].age_ms, 800);
  send(61600, 0.01);
  send(62000, 2);
  assert.equal(await gateRef.current.measurement(), null);
  send(62200, 2);
  send(62400, 2);
  now += 2100;
  assert.equal(await gateRef.current.measurement(), null);
  send(65000, 2);
  assert.equal(await gateRef.current.measurement(), null);
});

test("missing weight never disables SN; only an in-flight submit disables the form", () => {
  const FormRecord = loadComponent("formRecord.jsx");
  for (const loading of [false, true]) {
    const html = renderToStaticMarkup(createElement(FormRecord, {
      validation: { id: 1, sn: "1234567890" },
      weightCheck: createElement("button", { type: "button" }, "Weight Check"),
      loading,
    }));
    assert.match(html, /<input[^>]*name="sn"/);
    assert.equal(/<fieldset[^>]*disabled/.test(html), loading);
    assert.ok(html.indexOf("Weight Check") < html.indexOf('name="sn"'));
  }
});

test("only first displayed input has autofocus in FormRecord", () => {
  const FormRecord = loadComponent("formRecord.jsx");

  // When sn is valid, sn gets autofocus
  const htmlWithSn = renderToStaticMarkup(createElement(FormRecord, {
    validation: { id: 1, sn: "1234567890", sn_carton: "1234567890", pcb_idu: "1234" },
    loading: false,
  }));
  const snMatch = htmlWithSn.match(/<input[^>]*name="sn"[^>]*>/);
  assert.ok(snMatch && /autofocus/i.test(snMatch[0]), "sn input should have autofocus when valid");
  const pcbMatchWithSn = htmlWithSn.match(/<input[^>]*name="pcb_idu"[^>]*>/);
  assert.ok(pcbMatchWithSn && !/autofocus/i.test(pcbMatchWithSn[0]), "pcb_idu should not have autofocus when sn is first");

  // When sn is not present/valid, next visible field (pcb_idu) gets autofocus
  const htmlWithoutSn = renderToStaticMarkup(createElement(FormRecord, {
    validation: { id: 1, pcb_idu: "1234", sn_carton: "1234567890" },
    loading: false,
  }));
  const snMatchEmpty = htmlWithoutSn.match(/<input[^>]*name="sn"[^>]*>/);
  assert.equal(snMatchEmpty, null, "inactive SN must not be submitted");
  const pcbMatch = htmlWithoutSn.match(/<input[^>]*name="pcb_idu"[^>]*>/);
  assert.ok(pcbMatch && /autofocus/i.test(pcbMatch[0]), "first visible input (pcb_idu) should have autofocus");
});

test("FormRecord adjusts grid columns dynamically based on visible field count", () => {
  const FormRecord = loadComponent("formRecord.jsx");

  // 1 field -> grid-cols-1
  const html1 = renderToStaticMarkup(createElement(FormRecord, {
    validation: { id: 1, sn: "1234567890" },
  }));
  assert.match(html1, /grid grid-cols-1 gap-4/);
  assert.doesNotMatch(html1, /sm:grid-cols-2/);

  // 2 fields -> sm:grid-cols-2
  const html2 = renderToStaticMarkup(createElement(FormRecord, {
    validation: { id: 1, sn: "1234567890", sn_carton: "1234567890" },
  }));
  assert.match(html2, /grid grid-cols-1 sm:grid-cols-2 gap-4/);
  assert.doesNotMatch(html2, /lg:grid-cols-3/);

  // 3+ fields -> sm:grid-cols-2 lg:grid-cols-3
  const html3 = renderToStaticMarkup(createElement(FormRecord, {
    validation: { id: 1, sn: "1234567890", sn_carton: "1234567890", pcb_idu: "1234" },
  }));
  assert.match(html3, /grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4/);

  // Edit mode (onCancel provided) -> fixed 1 row 1 input (grid-cols-1)
  const htmlEdit = renderToStaticMarkup(createElement(FormRecord, {
    validation: { id: 1, sn: "1234567890", sn_carton: "1234567890", pcb_idu: "1234" },
    onCancel: () => {},
  }));
  assert.match(htmlEdit, /grid grid-cols-1 gap-4/);
  assert.doesNotMatch(htmlEdit, /sm:grid-cols-2/);
});
