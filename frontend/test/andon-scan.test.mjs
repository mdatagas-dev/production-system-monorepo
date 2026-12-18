import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { transformSync } from "next/dist/build/swc/index.js";

const require = createRequire(import.meta.url);
const { code } = transformSync(readFileSync(new URL("../src/app/manage/scannings/scan/[id]/page.jsx", import.meta.url), "utf8"), {
  filename: "page.jsx",
  jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } } },
  module: { type: "commonjs" },
});

// Exercise the real submit handler; no backend writes or serial hardware.
function scanPage({ response = { status: 201, body: { data: { id: "saved" }, message: "Saved" } }, fails = false, bom = [], andonError = "", andonStatus = "connected" } = {}) {
  const events = [], sounds = [], state = [], exports = {};
  let cursor = 0, refCursor = 0, effectCursor = 0;
  const refs = [], dependencies = [];
  let pendingEffects = [];
  function FormRecord() {}
  function Button() {}
  function Siren() {}
  function Unplug() {}
  function Upload() {}
  runInNewContext(code, {
    exports,
    console: { log() {}, error() {} },
    window: {},
    Audio: class {
      constructor(src) { this.src = src; }
      pause() {}
      addEventListener() {}
      async play() { sounds.push([this.src, this.loop]); }
    },
    sessionStorage: { getItem: () => "registration", setItem() {} },
    FormData: class { constructor(form) { this.form = form; } entries() { return Object.entries(this.form.data); } },
    require(id) {
      if (id === "react") return { ...require(id),
        useRef: (current) => refs[refCursor++] ??= { current },
        useEffect(effect, deps) {
          const index = effectCursor++;
          if (!dependencies[index] || deps.some((dep, i) => !Object.is(dep, dependencies[index][i])))
            pendingEffects.push(effect);
          dependencies[index] = deps;
        },
        useState(initial) {
          const index = cursor++;
          // Existing scan page: dataResult is slot 8, bomlist is slot 11.
          if (!(index in state)) state[index] = index === 8 ? { id: "registration", model: "AC" } : index === 11 ? bom : initial;
          return [state[index], (next) => { state[index] = typeof next === "function" ? next(state[index]) : next; }];
        },
      };
      if (id === "@/hooks/use-andon") return { useAndon: () => ({
        status: andonStatus, error: andonError, state: "RUN",
        result: (ok) => events.push(ok ? "PASS" : "FAIL"),
        unknown: () => events.push("UNKNOWN"), acknowledge: () => events.push("ACK"),
      }) };
      if (id === "@/lib/fetchWithAuth") return async (url, options, includeStatus) => {
        if (url.endsWith("/rdps/scan")) return { validation: { id: "registration" } };
        if (url.endsWith("/rdps/scale-mode")) {
          const { id_regist, use_scale } = JSON.parse(options.body);
          assert.equal(id_regist, "registration");
          assert.equal(options.method, "PUT");
          events.push(use_scale ? "ON" : "OFF");
          return { use_scale, weight_spec: use_scale ? { revision: "test" } : null };
        }
        assert.equal(includeStatus, true);
        events.push("POST");
        if (fails) throw new Error("Network lost");
        return response;
      };
      if (id === "@/lib/urlEndPoint") return "http://test";
      // Id registrasi kini datang dari URL, bukan sessionStorage.
      if (id === "next/navigation") return { useParams: () => ({ id: "registration" }) };
      if (id === "@/components/form/formRecord") return FormRecord;
      if (id === "@/components/common/Button") return Button;
      if (id === "@/components/layout/PageContainer") return { PageContainer: ({ children }) => children };
      if (id === "@/lib/categories") return { badgeClass: () => "badge" };
      if (id === "lucide-react") return { Siren, Unplug, Upload };
      if (id.startsWith("@/") || id === "next/link") return () => null;
      return require(id);
    },
  });
  const tree = exports.default();
  const find = (node, type = FormRecord, id) => {
    if (!node || typeof node !== "object") return null;
    if (node.type === type && (!id || node.props.id === id)) return node;
    for (const child of [node.props?.children].flat()) {
      const found = find(child, type, id);
      if (found) return found;
    }
    return null;
  };
  let form = find(tree);
  assert.ok(form);
  return {
    layout: find(tree, "div"), form,
    scaleMode(enabled) {
      cursor = refCursor = effectCursor = 0;
      const page = exports.default();
      const radios = find(page, "fieldset").props.children[2].props.children;
      return radios[enabled ? 0 : 1].props.children[0].props.onChange();
    },
    currentForm() {
      cursor = refCursor = effectCursor = 0;
      return find(exports.default()).props;
    },
    notice: find(tree, "p", "andon-notice"), andonButton: find(tree, Button), Button, Siren, Unplug,
    events, sounds, get feedback() { return state[9]; },
    invalid: form.props.onInvalid,
    render() {
      cursor = refCursor = effectCursor = 0;
      pendingEffects = [];
      form = find(exports.default());
      form.props.snRef.current = { focus() {
        if (!form.props.loading) events.push("FOCUS");
      } };
      pendingEffects.forEach((effect) => effect());
    },
    submit: (data) => form.props.onSubmit({ preventDefault() {}, target: { data, reset() { events.push("RESET"); } } }),
  };
}

test("Andon exposes connection failures and unavailable serial access inline", () => {
  const failed = scanPage({ andonStatus: "error", andonError: "USB terputus" });
  assert.equal(failed.notice.props.children, "USB terputus");
  assert.equal(failed.andonButton.props.children, "Hubungkan Ulang Andon");
  assert.equal(failed.andonButton.props.disabled, false);
  const unavailable = scanPage({ andonStatus: "unsupported" });
  assert.match(unavailable.notice.props.children, /Web Serial.*HTTPS/);
  assert.equal(unavailable.andonButton.props.disabled, true);
  const connected = scanPage();
  assert.equal(connected.notice, null);
  assert.equal(connected.andonButton.props.children, "Putuskan Andon");
});

test("Andon shows loading dots while connecting and the disconnect icon when connected", () => {
  for (const andonStatus of ["disconnected", "connecting", "connected", "error"]) {
    const { andonButton, Siren, Unplug } = scanPage({ andonStatus });
    const busy = andonStatus === "connecting";
    assert.equal(andonButton.props.isLoading, busy);
    assert.equal(
      andonButton.props.icon,
      andonStatus === "connected" ? Unplug : Siren,
    );
  }
});

test("scan page stays within its viewport and reserves remaining space for the form", () => {
  const { layout, form } = scanPage();
  assert.match(layout.props.className, /h-full/);
  assert.match(layout.props.className, /flex-col/);
  assert.match(layout.props.className, /overflow-hidden/);
  assert.match(form.props.className, /min-h-0 flex-1/);
  assert.match(form.props.className, /overflow-y-auto/);
});

test("scan page sends PASS only after confirmed save; backend rejection sends FAIL", async () => {
  const saved = scanPage();
  await saved.submit({ sn: "SN1" });
  assert.deepEqual(saved.events, ["POST", "PASS", "RESET"]);
  assert.equal(saved.feedback.type, "success");
  const rejected = scanPage({ response: { status: 409, body: { error: "Duplicate" } } });
  await rejected.submit({ sn: "SN1" });
  assert.deepEqual(rejected.events, ["POST", "FAIL"]);
  assert.deepEqual(rejected.sounds, [["/studio/audio/failed.mp3", true]]);
  assert.equal(rejected.feedback.message, "Duplicate");
});

test("Save triggers alarms for carton and BOM mismatches before POST", async () => {
  const carton = scanPage();
  await carton.submit({ sn: "SN1", sn_carton: "SN2" });
  assert.deepEqual(carton.events, ["FAIL"]);
  assert.deepEqual(carton.sounds, [["/studio/audio/failed.mp3", true]]);
  const bom = scanPage({ bom: [{ pcb_idu: "9001786" }] });
  await bom.submit({ sn: "SN1", pcb_idu: "WRONG" });
  assert.equal(bom.feedback.message, "tidak sesuai bomlist pcb_idu : 9001786");
  assert.deepEqual(bom.events, ["FAIL"]);
  assert.deepEqual(bom.sounds, [["/studio/audio/failed.mp3", true]]);
  await bom.submit({ sn: "SN1", pcb_idu: "9001786" });
  assert.deepEqual(bom.events, ["FAIL", "POST", "PASS", "RESET"]);
  assert.deepEqual(bom.sounds.at(-1), ["/studio/audio/success.mp3", false]);
});

test("native validation during input does not trigger an alarm", () => {
  const native = scanPage();
  assert.equal(native.invalid, undefined);
  assert.deepEqual(native.events, []);
});

test("Tab-triggered submit restores input focus only after the fieldset is enabled", async () => {
  const page = scanPage();
  const saving = page.submit({ sn: "SN1" });
  page.render(); // Commit loading=true: the submit button and inputs are disabled.
  await saving;
  assert.deepEqual(page.events, ["POST", "PASS", "RESET"]);
  page.render(); // Commit loading=false before running effects.
  assert.deepEqual(page.events, ["POST", "PASS", "RESET", "FOCUS"]);
});

test("failed submit keeps focus in the error dialog instead of the input", async () => {
  const page = scanPage({ response: { status: 409, body: { error: "Duplicate" } } });
  const saving = page.submit({ sn: "SN1" });
  page.render();
  await saving;
  page.render();
  assert.deepEqual(page.events, ["POST", "FAIL"]);
});

test("network/server/malformed save outcomes never signal PASS or FAIL and keep input", async () => {
  for (const options of [
    { fails: true },
    { response: { status: 500, body: { error: "Server failed" } } },
    { response: { status: 201, body: {} } },
  ]) {
    const page = scanPage(options);
    await page.submit({ sn: "SN1" });
    assert.deepEqual(page.events, ["POST", "UNKNOWN"]);
    assert.deepEqual(page.sounds, []);
    assert.equal(page.feedback.type, "unknown");
    assert.match(page.feedback.message, /Periksa riwayat/);
  }
});

test("fetch helper preserves existing responses and optionally exposes HTTP status", async () => {
  const source = readFileSync(new URL("../src/lib/fetchWithAuth.js", import.meta.url), "utf8");
  const module = { exports: {} };
  runInNewContext(source, {
    module, require: () => "http://test", fetch: async () => ({ status: 409, json: async () => ({ error: "Duplicate" }) }),
  });
  assert.equal((await module.exports("http://test")).error, "Duplicate");
  const response = await module.exports("http://test", {}, true);
  assert.equal(response.status, 409);
  assert.equal(response.body.error, "Duplicate");
});

test("scale OFF removes the weight gate and ON restores it", async () => {
  const page = scanPage();
  await page.scaleMode(true);
  assert.ok(page.currentForm().weightCheck);
  await page.scaleMode(false);

  assert.equal(page.currentForm().weightCheck, null);
  await page.scaleMode(true);
  assert.ok(page.currentForm().weightCheck);
  assert.deepEqual(page.events, ["ON", "OFF", "ON"]);
});
