import assert from "node:assert/strict";
import { test } from "node:test";
import { createSerialSession } from "../src/lib/serial-session.mjs";

test("cancel releases the reader before closing; reconnect can read again", async () => {
  const events = [];
  const port = {
    async open() {
      this.readable = new ReadableStream({
        start(controller) { controller.enqueue(new Uint8Array([13, 10])); },
        cancel() { events.push("cancel"); },
      });
    },
    async close() {
      assert.equal(this.readable.locked, false);
      events.push("close");
    },
  };
  for (let attempt = 0; attempt < 2; attempt++) {
    const session = createSerialSession(port, (bytes) => {
      assert.deepEqual([...bytes], [13, 10]);
      events.push("read");
    }, (error) => { throw error; });
    const { finished } = await session.start({ baudRate: 9600 });
    await Promise.all([session.close(), session.close()]);
    await finished;
  }
  assert.deepEqual(events, ["read", "cancel", "close", "read", "cancel", "close"]);
});

test("cleanup requested while opening still closes the port", async () => {
  let finishOpen;
  let closed = false;
  const session = createSerialSession({
    open: () => new Promise((resolve) => { finishOpen = resolve; }),
    close: async () => { closed = true; },
  }, () => assert.fail("Unexpected bytes"), () => assert.fail("Unexpected error"));
  const starting = session.start({ baudRate: 9600 });
  const closing = session.close();
  assert.equal(closed, false);
  finishOpen();
  await closing;
  await (await starting).finished;
  assert.equal(closed, true);
});

test("recoverable read error releases the old stream and resumes reading", async () => {
  const errors = [], values = [];
  let stream;
  const port = {
    get readable() { return stream; },
    async open() {
      stream = new ReadableStream({ start(controller) {
        controller.error(new Error("Parity error"));
      } });
    },
    async close() { assert.equal(stream.locked, false); },
  };
  const session = createSerialSession(port, (bytes) => values.push(...bytes), (error) => {
    errors.push(error.message);
    stream = new ReadableStream({ start(controller) {
      controller.enqueue(new Uint8Array([42]));
      controller.close();
    } });
  });
  await (await session.start({ baudRate: 9600 })).finished;
  assert.deepEqual(errors, ["Parity error"]);
  assert.deepEqual(values, [42]);
});

test("fatal unplug exits and releases its reader", async () => {
  let stream, original, closed = false;
  const port = {
    get readable() { return stream; },
    async open() {
      original = stream = new ReadableStream({ start(controller) {
        controller.error(new Error("Device removed"));
      } });
    },
    async close() {
      assert.equal(original.locked, false);
      closed = true;
    },
  };
  const session = createSerialSession(port, assert.fail, () => { stream = null; });
  await (await session.start({ baudRate: 9600 })).finished;
  assert.equal(closed, true);
});
