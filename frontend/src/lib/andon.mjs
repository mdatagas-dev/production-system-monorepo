import { createSerialSession } from "./serial-session.mjs";

// Durasi lampu hijau setelah PASS sebelum kembali ke RUN. Jika terlalu cepat, lampu hijau tidak terlihat.
export const GREEN_MS = 4500;
const REPLY_MS = 1500;

// One in-flight command: firmware replies have no request IDs.
export function createAndon(
  port,
  { onState = () => {}, onError = () => {} } = {},
) {
  let stopped = false,
    ready = false,
    alarm = false,
    pending,
    heartbeat,
    greenTimer,
    bootTimer,
    bootResolve;
  let revision = 0,
    state = "IDLE",
    buffer = "",
    queue = Promise.resolve(),
    closing;
  const decoder = new TextDecoder();
  const cancelGreen = () => {
    revision++;
    clearTimeout(greenTimer);
  };
  const fail = (cause) => {
    if (stopped) return;
    onError(cause);
    void close(false);
  };
  const session = createSerialSession(
    port,
    (bytes) => {
      buffer += decoder.decode(bytes, { stream: true });
      if (buffer.length > 1024)
        return fail(new Error("Balasan Andon terlalu panjang"));
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        if (!line) continue;
        if (line.startsWith("ANDON READY")) {
          if (ready) fail(new Error("Andon restart; hubungkan ulang"));
          continue;
        }
        if (line.startsWith("WARN") || line.startsWith("ERR")) {
          fail(new Error(line));
          return;
        }
        if (!pending) continue;
        if (line === "PONG" && pending.command === "PING")
          pending.resolve(line);
        else {
          // Legacy towers report four relays. Newer firmware adds a fifth and SL.
          const match =
            /^OK (IDLE|RUN|PASS|FAIL|TEST|MANUAL|LINK_LOST) R=[01]{4,5} BZ=[01](?: SL=[01])?$/.exec(
              line,
            );
          if (match && pending.command !== "PING") {
            const expected = {
              RUN: "RUN",
              PASS: "PASS",
              FAIL: "FAIL",
              OFF: "IDLE",
            }[pending.command];
            if (expected && match[1] !== expected)
              return fail(new Error("State Andon tidak sesuai perintah"));
            state = match[1];
            onState(state);
            pending.resolve(line);
          }
        }
      }
    },
    fail,
  );

  function command(text, current = () => true) {
    const task = queue.then(async () => {
      if (stopped || !current()) return false;
      let timeout, writer;
      const reply = new Promise((resolve, reject) => {
        pending = { command: text, resolve, reject };
      });
      const deadline = new Promise((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Andon tidak merespons; hubungkan ulang")),
          REPLY_MS,
        );
      });
      try {
        writer = port.writable.getWriter();
        await Promise.race([
          Promise.all([
            writer.write(new TextEncoder().encode(`${text}\n`)),
            reply,
          ]),
          deadline,
        ]);
        return true;
      } finally {
        clearTimeout(timeout);
        pending = null;
        writer?.releaseLock();
      }
    });
    queue = task.catch(fail);
    return task;
  }

  async function close(off = true) {
    if (closing) return closing;
    ready = false;
    cancelGreen();
    clearInterval(heartbeat);
    clearTimeout(bootTimer);
    bootResolve?.();
    closing = (async () => {
      if (off && !stopped) {
        try {
          await command("OFF");
        } catch {
          /* Disconnected: cannot guarantee OFF. */
        }
      }
      stopped = true;
      pending?.reject(new Error("Koneksi Andon ditutup"));
      await queue;
      // Native port.close handles the streams once both locks are released.
      await session.close();
    })().catch((cause) => onError(cause));
    return closing;
  }

  return {
    async start() {
      const { finished } = await session.start({ baudRate: 115200 });
      void finished.then(() => fail(new Error("Koneksi Andon terputus")), fail);
      if (stopped || closing) return;
      // Nano commonly resets on open. Do not send scan results during boot.
      await new Promise((resolve) => {
        bootResolve = resolve;
        bootTimer = setTimeout(resolve, 2000);
      });
      if (stopped || closing) return;
      await command("PING");
      await command("STATUS");
      // Preserve a latched alarm on reconnect; never replay an old PASS.
      alarm = state === "FAIL";
      await command(alarm ? "FAIL" : "RUN");
      if (stopped || closing) return;
      ready = true;
      heartbeat = setInterval(() => {
        if (pending) return;
        // Refresh FAIL before the firmware's 10-second buzzer timeout.
        if (alarm) void command("FAIL", () => alarm && ready).catch(() => {});
        else void command("PING").catch(() => {});
      }, 3000);
    },
    result(passed) {
      cancelGreen();
      if (!ready || stopped) return;
      alarm = !passed;
      const version = revision;
      void command(passed ? "PASS" : "FAIL", () => revision === version)
        .then((sent) => {
          if (sent && passed && revision === version && !stopped) {
            greenTimer = setTimeout(() => {
              void command("RUN", () => revision === version).catch(() => {});
            }, GREEN_MS);
          }
        })
        .catch(() => {});
    },
    unknown() {
      if (alarm) return;
      cancelGreen();
      if (ready && !stopped) {
        const version = revision;
        void command("STATUS", () => revision === version)
          .then((sent) => {
            if (!sent || revision !== version) return;
            alarm = state === "FAIL";
            return command(alarm ? "FAIL" : "RUN", () => revision === version);
          })
          .catch(() => {});
      }
    },
    close,
  };
}
