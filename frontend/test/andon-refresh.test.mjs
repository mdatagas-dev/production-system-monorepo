import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { transformSync } from "next/dist/build/swc/index.js";

const { code } = transformSync(readFileSync(new URL("../src/hooks/use-andon.js", import.meta.url), "utf8"), {
  filename: "use-andon.js", module: { type: "commonjs" },
});
const port = id => ({ getInfo: () => ({ usbVendorId: 123, usbProductId: id }) });

async function mount(storage, ports, opened) {
  const exports = {};
  let effect, status, prompts = 0;
  const listeners = new Map();
  const serial = {
    async getPorts() { return ports; },
    async requestPort() { prompts++; return ports[0]; },
    addEventListener(type, listener) { listeners.set(type, listener); },
    removeEventListener(type) { listeners.delete(type); },
  };
  runInNewContext(code, {
    exports, clearTimeout, setTimeout, navigator: { serial },
    window: { isSecureContext: true, localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    } },
    require(name) {
      if (name === "react") return {
        useRef: current => ({ current }),
        useEffect(fn) { effect = fn; },
        useState(initial) {
          if (initial !== "disconnected") return [initial, () => {}];
          status = initial;
          return [initial, next => { status = next; }];
        },
      };
      assert.equal(name, "@/lib/andon.mjs");
      return { createAndon: device => ({
        async start() { opened.push(device); }, async close() {},
      }) };
    },
  });
  const hook = exports.useAndon();
  const cleanup = effect();
  await new Promise(resolve => setImmediate(resolve));
  return { ...hook, cleanup, emit: (type, target) => listeners.get(type)?.({ target }), get status() { return status; }, get prompts() { return prompts; } };
}

test("refresh restores verified Andon without prompting and manual disconnect persists", async () => {
  const storage = new Map(), opened = [], scale = port(2);
  const first = await mount(storage, [port(1), scale], opened);
  assert.equal(first.status, "disconnected");
  await first.connect();
  assert.equal(first.status, "connected");
  first.cleanup();
  const andon = port(1);
  const refreshed = await mount(storage, [scale, andon], opened);
  assert.equal(refreshed.status, "connected");
  assert.equal(refreshed.prompts, 0);
  assert.equal(opened[1], andon);
  await refreshed.disconnect();
  refreshed.cleanup();
  const last = await mount(storage, [andon, scale], opened);
  assert.equal(last.status, "disconnected");
  assert.equal(opened.length, 2);
  last.cleanup();
});

test("refresh skips missing and ambiguous USB matches", async () => {
  const storage = new Map(), opened = [];
  const first = await mount(storage, [port(1)], opened);
  await first.connect();
  first.cleanup();
  for (const ports of [[port(2)], [port(1), port(1)]]) {
    const page = await mount(storage, ports, opened);
    assert.equal(page.status, "disconnected");
    assert.equal(page.prompts, 0);
    page.cleanup();
  }
  assert.equal(opened.length, 1);
});

test("reopening the browser with USB absent restores on attachment until manual disconnect", async () => {
  const storage = new Map(), opened = [];
  const first = await mount(storage, [port(1)], opened);
  await first.connect();
  first.cleanup();
  const ports = [port(2)];
  const next = await mount(storage, ports, opened);
  const andon = port(1);
  ports.push(andon);
  await next.emit("connect", andon);
  assert.equal(next.status, "connected");
  assert.equal(next.prompts, 0);
  assert.equal(opened[1], andon);
  next.emit("disconnect", andon);
  await new Promise(resolve => setImmediate(resolve));
  await next.emit("connect", andon);
  assert.equal(opened.length, 3);
  await next.disconnect();
  await next.emit("connect", andon);
  assert.equal(opened.length, 3);
  next.cleanup();
});

test("opening scan with an authorized Nano needs no saved choice or click", async () => {
  const info = { usbVendorId: 6790, usbProductId: 29987 };
  const nano = { getInfo: () => info };
  const storage = new Map(), opened = [];
  const page = await mount(storage, [port(2), nano], opened);
  assert.equal(page.status, "connected");
  assert.equal(page.prompts, 0);
  assert.equal(opened[0], nano);
  await page.disconnect();
  page.cleanup();
  const paused = await mount(storage, [nano], opened);
  assert.equal(paused.status, "disconnected");
  paused.cleanup();
  const scale = await mount(new Map([["gas.scalePort", JSON.stringify(info)]]), [nano], opened);
  assert.equal(scale.status, "disconnected");
  scale.cleanup();
  assert.equal(opened.length, 1);
});
