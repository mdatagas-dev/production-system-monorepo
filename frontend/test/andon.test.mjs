import assert from "node:assert/strict";
import { test } from "node:test";
import { createAndon, GREEN_MS } from "../src/lib/andon.mjs";

const flush = async () => { for (let i = 0; i < 80; i++) await Promise.resolve(); };

function device(initial = "IDLE", extended = false) {
  return {
    state: initial, commands: [], hold: false, writeFails: false, writeHangs: false, closes: 0,
    async open(settings) {
      assert.equal(settings.baudRate, 115200);
      this.readable = new ReadableStream({ start: (controller) => { this.reader = controller; } });
      this.writable = new WritableStream({ write: (bytes) => {
        if (this.writeFails) throw new Error("Write failed");
        if (this.writeHangs) return new Promise(() => {});
        const command = new TextDecoder().decode(bytes).trim();
        this.commands.push(command);
        if (["RUN", "PASS", "FAIL"].includes(command)) this.state = command;
        if (command === "OFF") this.state = "IDLE";
        if (!this.hold) this.reply(command);
      } });
    },
    send(line) { this.reader.enqueue(new TextEncoder().encode(line)); },
    reply(command) {
      const relays = { IDLE: "0000", RUN: "0100", PASS: "0010", FAIL: "1000" }[this.state];
      const line = command === "PING" ? "PONG\r\n" : `OK ${this.state} R=${relays}${extended ? "0" : ""} BZ=0${extended ? " SL=0" : ""}\r\n`;
      // Arbitrary byte splits, including CR/LF in separate chunks.
      for (let i = 0; i < line.length; i += 3) this.send(line.slice(i, i + 3));
    },
    async close() {
      assert.equal(this.readable.locked, false);
      assert.equal(this.writable.locked, false);
      this.closes++;
    },
  };
}

async function connected(t, initial, extended) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const port = device(initial, extended), states = [], errors = [];
  const andon = createAndon(port, { onState: (state) => states.push(state), onError: (error) => errors.push(error.message) });
  const starting = andon.start();
  await flush();
  assert.equal(port.commands.length, 0, "allow Nano boot before handshake");
  t.mock.timers.tick(2000); await flush(); await starting;
  t.after(() => andon.close(false));
  return { port, andon, states, errors };
}

test("handshake, fragmented replies, green for 1 second then yellow, heartbeat, OFF cleanup", async (t) => {
  const { port, andon, errors } = await connected(t);
  assert.deepEqual(port.commands, ["PING", "STATUS", "RUN"]);
  andon.result(true); await flush();
  assert.equal(port.state, "PASS");
  t.mock.timers.tick(GREEN_MS - 1); await flush();
  assert.equal(port.state, "PASS");
  t.mock.timers.tick(1); await flush();
  assert.equal(port.state, "RUN");
  t.mock.timers.tick(2000); await flush();
  assert.equal(port.commands.at(-1), "PING");
  await andon.close();
  assert.equal(port.commands.at(-1), "OFF");
  assert.equal(port.closes, 1);
  t.mock.timers.tick(20000); await flush();
  assert.equal(port.commands.at(-1), "OFF");
  assert.deepEqual(errors, []);
});

test("failure cancels yellow, buzzer stays active, and only next successful scan clears it", async (t) => {
  const { port, andon } = await connected(t);
  andon.result(true); await flush();
  t.mock.timers.tick(900);
  andon.result(false); await flush();
  const count = port.commands.length;
  for (let i = 0; i < 4; i++) {
    t.mock.timers.tick(3000); await flush();
  }
  assert.deepEqual(port.commands.slice(count), Array(4).fill("FAIL"));
  t.mock.timers.tick(1100); await flush();
  assert.equal(port.state, "FAIL");
  assert.equal(port.commands.at(-1), "FAIL");
  andon.result(true); await flush();
  assert.equal(port.state, "PASS");
  t.mock.timers.tick(GREEN_MS); await flush();
  assert.equal(port.state, "RUN");
});

test("new result invalidates an old in-flight PASS timer and queued results", async (t) => {
  const { port, andon } = await connected(t);
  port.hold = true;
  andon.result(true); await flush();
  andon.result(true);
  andon.result(false);
  port.hold = false;
  port.reply("PASS"); await flush();
  t.mock.timers.tick(1000); await flush();
  assert.equal(port.state, "FAIL");
  assert.deepEqual(port.commands.slice(3), ["PASS", "FAIL"]);
});

test("reconnect preserves red, but replaces stale green with yellow", async (t) => {
  const { port, andon } = await connected(t, "FAIL");
  assert.deepEqual(port.commands, ["PING", "STATUS", "FAIL"]);
  assert.equal(port.state, "FAIL");
  await andon.close(false);
  const other = device("PASS");
  const next = createAndon(other);
  const starting = next.start(); await flush();
  t.mock.timers.tick(2000); await flush(); await starting;
  assert.deepEqual(other.commands, ["PING", "STATUS", "RUN"]);
  await next.close(false);
});

test("unknown save outcome cancels old green without clearing a red alarm", async (t) => {
  const { port, andon } = await connected(t);
  andon.result(true); await flush();
  andon.unknown(); await flush();
  assert.equal(port.state, "RUN");
  andon.result(false); await flush();
  andon.unknown(); await flush();
  assert.equal(port.state, "FAIL");
  assert.equal(port.commands.at(-1), "FAIL");
});

test("missing replies close session and never replay scan commands", async (t) => {
  const { port, andon, errors } = await connected(t);
  port.hold = true;
  andon.result(true); await flush();
  t.mock.timers.tick(1500); await flush();
  assert.match(errors[0], /tidak merespons/);
  assert.equal(port.closes, 1);
  andon.result(true);
  t.mock.timers.tick(10000); await flush();
  assert.equal(port.commands.at(-1), "PASS");
});

test("write failure disconnects with no pending yellow", async (t) => {
  const { port, andon, errors } = await connected(t);
  port.writeFails = true;
  andon.result(false); await flush();
  assert.match(errors[0], /Write failed/);
  assert.equal(port.closes, 1);
});

test("stalled writes time out and release the writer before port close", async (t) => {
  const { port, andon, errors } = await connected(t);
  port.writeHangs = true;
  andon.result(true); await flush();
  t.mock.timers.tick(1500); await flush();
  assert.match(errors[0], /tidak merespons/);
  assert.equal(port.closes, 1);
});

test("unplug during green invalidates the connection and cancels yellow", async (t) => {
  const { port, andon, errors } = await connected(t);
  andon.result(true); await flush();
  port.reader.close(); await flush();
  t.mock.timers.tick(2000); await flush();
  assert.match(errors[0], /terputus/);
  assert.equal(port.commands.at(-1), "PASS");
  assert.equal(port.closes, 1);
});

test("wrong device without PONG is rejected before any lamp command", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const port = device(), errors = [];
  port.hold = true;
  const andon = createAndon(port, { onError: error => errors.push(error.message) });
  const starting = assert.rejects(andon.start(), /tidak merespons/);
  await flush();
  t.mock.timers.tick(2000); await flush();
  port.send("ST,NT,+ 0.0000kg\r\n");
  t.mock.timers.tick(1500); await flush(); await starting;
  await andon.close(false);
  assert.deepEqual(port.commands, ["PING"]);
  assert.equal(port.closes, 1);
  assert.match(errors[0], /tidak merespons/);
});

test("unexpected Nano restart invalidates the session", async (t) => {
  const { port, andon, errors } = await connected(t);
  andon.result(true); await flush();
  port.send("ANDON READY v1.0\r\n"); await flush();
  t.mock.timers.tick(2000); await flush();
  assert.match(errors[0], /restart/);
  assert.equal(port.commands.at(-1), "PASS");
  assert.equal(port.closes, 1);
});

test("cleanup during boot cancels handshake and closes the unlocked port", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const port = device(), andon = createAndon(port);
  const starting = andon.start(); await flush();
  await andon.close(false); await starting;
  t.mock.timers.tick(10000); await flush();
  assert.deepEqual(port.commands, []);
  assert.equal(port.closes, 1);
});

test("five-relay Andon with SL connects and confirms scan results", async (t) => {
  const { port, andon, states, errors } = await connected(t, "IDLE", true);
  assert.deepEqual(port.commands, ["PING", "STATUS", "RUN"]);
  andon.result(true);
  await flush();
  assert.deepEqual(states, ["IDLE", "RUN", "PASS"]);
  assert.deepEqual(errors, []);
});
