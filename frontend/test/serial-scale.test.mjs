import { claimPort } from "../src/lib/serial-port-lock.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { transformSync } from "next/dist/build/swc/index.js";
import { createSerialSession } from "../src/lib/serial-session.mjs";
import { createScaleDecoder } from "../src/lib/scale-parser.mjs";

const settings = { baudRate: 9600, dataBits: 8, stopBits: 1, parity: "none", flowControl: "none" };
const { code } = transformSync(readFileSync(new URL("../src/hooks/use-serial-scale.js", import.meta.url), "utf8"), {
  filename: "use-serial-scale.js", module: { type: "commonjs" },
});

function port(info = { usbVendorId: 123, usbProductId: 456 }) {
  return {
    opens: 0, closes: 0, failures: 0, available: true,
    getInfo: () => info,
    async open(options) {
      assert.equal(options.baudRate, 9600);
      this.opens++;
      if (this.failures-- > 0) throw new Error("Port busy");
      assert.ok(!this.stream || !this.stream.locked, "previous reader must be released");
      this.stream = this.readable = new ReadableStream({ start: (controller) => { this.controller = controller; } });
    },
    async close() {
      assert.equal(this.stream.locked, false);
      this.closes++;
      this.readable = null;
    },
    send(raw = "ST,NT,+ 10.0000kg") { this.controller.enqueue(new TextEncoder().encode(`${raw}\r\n`)); },
    fail() {
      this.readable = null;
      this.controller.error(new Error("Device removed"));
    },
  };
}

// Run the real hook/session with a tiny hook clock; no browser or hardware required.
function harness(ports, autoConnect = true, chooseScale = true, storage = new Map(), watchdog = false) {
  const slots = [], timers = new Map(), listeners = new Map();
  let cursor = 0, time = 0, id = 0, dirty = false, pendingEffects = [], value, destroyed = false;
  const serial = {
    ports, gets: 0, prompts: 0, chosen: null,
    async getPorts() { this.gets++; return this.ports.filter((port) => port.available); },
    async requestPort() { this.prompts++; if (!this.chosen) throw Object.assign(new Error("Cancelled"), { name: "NotFoundError" }); return this.chosen; },
    addEventListener(type, listener) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(listener); },
    removeEventListener(type, listener) { listeners.get(type).delete(listener); },
    emit(type, target) { for (const listener of listeners.get(type) || []) listener({ target }); },
  };
  const react = {
    useRef(initial) { const index = cursor++; return slots[index] ||= { current: initial }; },
    useState(initial) {
      const index = cursor++;
      slots[index] ??= { value: initial };
      return [slots[index].value, (next) => {
        assert.equal(destroyed, false, "no state updates after unmount");
        if (!Object.is(next, slots[index].value)) { slots[index].value = next; dirty = true; }
      }];
    },
    useEffect(effect, deps) {
      const index = cursor++, previous = slots[index];
      if (!previous || !deps || deps.some((dep, i) => !Object.is(dep, previous.deps[i]))) {
        slots[index] = { effect, deps, cleanup: previous?.cleanup };
        pendingEffects.push(slots[index]);
      }
    },
  };
  const addTimer = (fn, delay, interval = false) => { timers.set(++id, { fn, delay, at: time + delay, interval }); return id; };
  const exports = {};
  runInNewContext(code, {
    exports, window: { isSecureContext: true, localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    } }, navigator: { serial }, performance: { now: () => time },
    setTimeout: (fn, delay) => addTimer(fn, delay), clearTimeout: (id) => timers.delete(id),
    setInterval: (fn, delay) => addTimer(fn, delay, true), clearInterval: (id) => timers.delete(id),
    require(name) {
      if (name === "@/lib/serial-port-lock.mjs") return { claimPort };
      if (name === "react") return react;
      if (name === "@/lib/serial-session.mjs") return { createSerialSession };
      if (name === "@/lib/scale-parser.mjs") return { createScaleDecoder };
      assert.fail(`Unexpected import ${name}`);
    },
  });
  const render = () => {
    cursor = 0; dirty = false;
    value = exports.useSerialScale({ autoConnect, settings, watchdog });
    const effects = pendingEffects; pendingEffects = [];
    for (const slot of effects) { slot.cleanup?.(); slot.cleanup = slot.effect(); }
  };
  const flush = async () => { for (let i = 0; i < 40; i++) { await Promise.resolve(); if (dirty) render(); } };
  render();
  if (autoConnect && chooseScale && ports.length === 1) {
    serial.chosen = ports[0];
    void value.connect(settings);
  }
  return {
    serial, storage, get scale() { return value; }, flush,
    async advance(ms) {
      const until = time + ms;
      while (true) {
        const next = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [id, timer] = next; time = timer.at;
        if (timer.interval) timer.at += timer.delay; else timers.delete(id);
        timer.fn(); await flush();
      }
      time = until; await flush();
    },
    strictRemount() {
      const effects = slots.filter((slot) => slot.effect);
      for (const slot of effects) slot.cleanup?.();
      for (const slot of effects) slot.cleanup = slot.effect();
    },
    async destroy() {
      for (const slot of slots) slot.cleanup?.();
      destroyed = true;
      await flush();
      assert.equal(timers.size, 0, "all refresh/retry timers removed");
      for (const entries of listeners.values()) assert.equal(entries.size, 0);
    },
  };
}

test("reconnects the explicitly selected scale after unplug, clears old readings, and honors manual disconnect", async () => {
  const device = port(), h = harness([device]);
  await h.flush();
  assert.equal(device.opens, 1);
  assert.equal(h.serial.prompts, 1);
  device.send(); await h.flush(); await h.advance(250);
  assert.equal(h.scale.reading.value, 10);
  const version = h.scale.getReadingVersion();
  device.available = false;
  h.serial.emit("disconnect", device);
  assert.equal(h.scale.getReading(), null, "disconnect invalidates synchronously");
  device.fail(); await h.flush();
  assert.equal(h.scale.reading, null);
  assert.ok(h.scale.getReadingVersion() > version);
  await h.advance(1000);
  assert.equal(device.opens, 1);
  device.available = true;
  h.serial.emit("connect", device); h.serial.emit("connect", device);
  await h.flush();
  assert.equal(device.opens, 2, "only one reopen despite duplicate connect events");
  assert.equal(h.scale.status, "reading");
  assert.equal(h.scale.getReading(), null, "new session needs a new frame");
  await h.scale.disconnect(); await h.flush();
  h.serial.emit("connect", device); await h.advance(60000);
  assert.equal(device.opens, 2, "manual Disconnect pauses automatic retries");
  h.serial.chosen = device;
  const connecting = h.scale.connect(settings); await h.flush();
  assert.equal(device.opens, 3);
  device.fail(); await h.flush(); await h.advance(1000);
  assert.equal(device.opens, 4, "manual Connect re-enables automatic recovery");
  await h.destroy(); await connecting;
  assert.equal(device.closes, 4);
});

test("refresh restores the chosen USB scale without a chooser or stale weight and ignores Andon", async () => {
  const device = port(), storage = new Map();
  const first = harness([device], true, true, storage);
  await first.flush();
  device.send(); await first.flush(); await first.advance(250);
  assert.equal(first.scale.reading.value, 10);
  await first.destroy();
  const andon = port({ usbVendorId: 234, usbProductId: 567 });
  const refreshed = harness([andon, device], true, false, storage);
  await refreshed.flush();
  assert.equal(device.opens, 2, "refresh reopens the selected scale");
  assert.equal(refreshed.serial.prompts, 0);
  assert.equal(andon.opens, 0);
  assert.equal(refreshed.scale.status, "reading");
  assert.equal(refreshed.scale.getReading(), null, "refresh requires a fresh scale frame");
  device.send("ST,NT,+ 11.0000kg"); await refreshed.flush(); await refreshed.advance(250);
  assert.equal(refreshed.scale.reading.value, 11);
  await refreshed.destroy();
});

test("manual disconnect disables reconnect across refresh until the operator connects again", async () => {
  const device = port(), storage = new Map();
  const first = harness([device], true, true, storage); await first.flush();
  await first.scale.disconnect(); await first.flush(); await first.destroy();
  const refreshed = harness([device], true, false, storage);
  await refreshed.flush(); await refreshed.advance(60000);
  assert.equal(device.opens, 1);
  refreshed.serial.chosen = device;
  void refreshed.scale.connect(settings); await refreshed.flush();
  assert.equal(device.opens, 2);
  await refreshed.destroy();
  const again = harness([device], true, false, storage); await again.flush();
  assert.equal(device.opens, 3);
  await again.destroy();
});

test("missing, revoked, ambiguous or unidentified scale permissions never open another port", async () => {
  const device = port(), storage = new Map();
  const first = harness([device], true, true, storage); await first.flush(); await first.destroy();
  const andon = port({ usbVendorId: 234, usbProductId: 567 });
  const absent = harness([andon], true, false, storage);
  await absent.flush(); await absent.advance(60000);
  assert.equal(andon.opens, 0); assert.equal(absent.serial.prompts, 0);
  absent.serial.ports.push(device); absent.serial.emit("connect", device); await absent.flush();
  assert.equal(device.opens, 2, "late USB attachment restores the remembered scale");
  await absent.destroy();
  const duplicate = port();
  const ambiguous = harness([device, duplicate], true, false, storage);
  await ambiguous.flush(); await ambiguous.advance(60000);
  assert.equal(device.opens, 2); assert.equal(duplicate.opens, 0);
  await ambiguous.destroy();
  const selecting = harness([device, duplicate], true, false, storage);
  selecting.serial.chosen = device;
  void selecting.scale.connect(settings); await selecting.flush(); await selecting.destroy();
  const onlyDuplicate = harness([duplicate], true, false, storage);
  await onlyDuplicate.flush(); await onlyDuplicate.advance(60000);
  assert.equal(duplicate.opens, 0, "ambiguous adapter identities cannot be remembered");
  await onlyDuplicate.destroy();
  const unknown = port({});
  const manual = harness([unknown], true, true); await manual.flush(); await manual.destroy();
  const reload = harness([unknown], true, false, manual.storage); await reload.flush();
  assert.equal(unknown.opens, 1, "ports without USB identity require a manual choice");
  await reload.destroy();
});

test("invalid preferences and blocked storage do not prevent manual connections", async () => {
  const device = port(), storage = new Map([["gas.scalePort", "not-json"]]);
  const h = harness([device], true, false, storage); await h.flush();
  assert.equal(device.opens, 0);
  storage.get = () => { throw new Error("Storage blocked"); };
  storage.set = () => { throw new Error("Storage blocked"); };
  storage.delete = () => { throw new Error("Storage blocked"); };
  h.serial.chosen = device; void h.scale.connect(settings); await h.flush();
  assert.equal(h.scale.status, "reading");
  await h.scale.disconnect(); await h.flush(); await h.destroy();
});

test("requires a user choice even with one authorized port (it may be Andon) and never switches devices", async () => {
  for (const devices of [[], [port()], [port(), port()]]) {
    const h = harness(devices, true, false); await h.flush(); await h.advance(60000);
    assert.equal(h.serial.prompts, 0);
    assert.ok(devices.every((device) => device.opens === 0));
    if (devices.length) {
      const selected = devices.at(-1);
      h.serial.chosen = selected;
      const connecting = h.scale.connect(settings); await h.flush();
      selected.available = false; selected.fail(); await h.flush(); await h.advance(60000);
      if (devices.length > 1) assert.equal(devices[0].opens, 0, "do not fall back to another authorized device");
      await h.destroy(); await connecting;
    } else await h.destroy();
  }
});

test("failed opens retry with capped backoff, and cleanup/StrictMode never double-open", async () => {
  const device = port(); device.failures = 10;
  const h = harness([device]); await h.flush();
  assert.equal(device.opens, 1);
  for (const [index, delay] of [1000, 2000, 4000, 8000, 16000, 30000, 30000].entries()) {
    await h.advance(delay - 1); assert.equal(device.opens, index + 1);
    await h.advance(1); assert.equal(device.opens, index + 2);
  }
  await h.destroy();
  const other = port(), strict = harness([other]);
  strict.strictRemount(); await strict.flush(); await strict.advance(1000);
  assert.equal(other.opens, 0, "cancelled chooser must not authorize automatic scale selection");
  const connecting = strict.scale.connect(settings); await strict.flush();
  assert.equal(other.opens, 1);
  strict.strictRemount(); await strict.flush(); await strict.advance(1000);
  assert.equal(other.opens, 2);
  assert.equal(other.closes, 1);
  await strict.destroy(); await connecting; assert.equal(other.closes, 2);
});

test("serial-debug remains manual and cancelled permission prompts do not retry the chooser", async () => {
  const device = port(), h = harness([device], false);
  await h.flush(); await h.advance(60000);
  assert.equal(device.opens, 0); assert.equal(h.serial.gets, 0);
  await h.scale.connect(settings); await h.advance(60000);
  assert.equal(h.serial.prompts, 1); assert.equal(device.opens, 0);
  h.serial.chosen = device;
  const connecting = h.scale.connect(settings); await h.flush();
  device.fail(); await h.flush(); await h.advance(60000);
  assert.equal(device.opens, 1);
  await h.destroy(); await connecting;
});

test("cleanup while a port is opening waits for release and does not start another attempt", async () => {
  const device = port();
  const open = device.open.bind(device);
  let release;
  device.open = async (settings) => {
    await new Promise((resolve) => { release = resolve; });
    return open(settings);
  };
  const h = harness([device]); await h.flush();
  h.serial.emit("connect", device); await h.flush();
  const cleanup = h.destroy();
  release(); await cleanup;
  assert.equal(device.opens, 1);
  assert.equal(device.closes, 1);
});

test("automatically recovers after repeated USB port replacement without opening Andon", async () => {
  let scale = port();
  const h = harness([scale]);
  await h.flush();
  const andon = port({ usbVendorId: 234, usbProductId: 567 });
  for (let cycle = 0; cycle < 3; cycle++) {
    scale.send();
    await h.flush();
    assert.equal(h.scale.getReading().value, 10);
    scale.available = false;
    h.serial.emit("disconnect", scale);
    await h.flush();
    assert.equal(scale.closes, 1);
    scale = port();
    h.serial.ports = [andon, scale];
    h.serial.emit("connect", scale);
    await h.flush();
    assert.equal(h.serial.prompts, 1);
    await h.advance(3000);
    assert.equal(h.scale.status, "reading");
    assert.equal(h.scale.getReading(), null);
    assert.equal(scale.opens, 1);
    assert.equal(andon.opens, 0);
  }
  await h.destroy();
});

test("scale never opens a reserved Andon port and allows manual recovery", async () => {
  const andon = port(), scale = port({ usbVendorId: 2, usbProductId: 3 });
  const storage = new Map([["gas.andonPort", JSON.stringify(andon.getInfo())]]);
  const h = harness([andon], true, true, storage);
  await h.flush();
  await h.advance(3000);
  assert.equal(andon.opens, 0);
  h.serial.ports.push(scale);
  h.serial.chosen = scale;
  void h.scale.connect(settings);
  await h.flush();
  assert.equal(h.scale.status, "reading");
  await h.destroy();
});

test("watchdog clears stale measurements and reopens the same port after silence", async () => {
  const device = port(), h = harness([device], true, true, new Map(), true);
  await h.flush();
  for (let i = 0; i < 10; i++) {
    device.send();
    await h.advance(400);
  }
  assert.equal(h.scale.getReading().value, 10);
  await h.advance(3000);
  assert.equal(h.scale.getReading(), null);
  assert.match(h.scale.error, /3 detik/);
  await h.advance(3000);
  assert.equal(device.closes, 1);
  assert.equal(device.opens, 2);
  assert.equal(h.serial.prompts, 1);
  device.send();
  await h.flush();
  await h.advance(200);
  assert.equal(h.scale.reading.value, 10);
  assert.match(h.storage.get("gas.scaleLog"), /Buka ulang/);
  await h.scale.disconnect();
  await h.advance(30000);
  assert.equal(device.opens, 2);
  await h.destroy();
});

test("continuous malformed frames are logged without cycling the USB port", async () => {
  const device = port(), h = harness([device], true, true, new Map(), true);
  await h.flush();
  for (let i = 0; i < 15; i++) {
    device.send("invalid");
    await h.advance(1000);
  }
  assert.equal(device.opens, 1);
  assert.match(h.scale.frameError, /malformed/);
  assert.match(h.storage.get("gas.scaleLog"), /Parser/);
  await h.destroy();
});

test("silent from startup retries with backoff and keeps a bounded log", async () => {
  const device = port(), storage = new Map([["gas.scaleLog", JSON.stringify(Array(50).fill("old"))]]);
  storage.set("gas.scalePort", JSON.stringify(device.getInfo()));
  const h = harness([device], true, false, storage, true);
  await h.flush();
  await h.advance(6000);
  assert.equal(device.opens, 2);
  await h.advance(6000);
  assert.equal(device.opens, 2);
  await h.advance(1000);
  assert.equal(device.opens, 3);
  assert.equal(JSON.parse(storage.get("gas.scaleLog")).length, 50);
  await h.destroy();
});
