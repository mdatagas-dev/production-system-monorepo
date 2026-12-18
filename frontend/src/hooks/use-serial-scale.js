"use client";

import { claimPort } from "@/lib/serial-port-lock.mjs";
import { useEffect, useRef, useState } from "react";
import { createSerialSession } from "@/lib/serial-session.mjs";
import { createScaleDecoder } from "@/lib/scale-parser.mjs";

const SCALE_PORT_KEY = "gas.scalePort";

const LOG_KEY = "gas.scaleLog";

export function scaleLog() {
  try {
    const entries = JSON.parse(window.localStorage.getItem(LOG_KEY));
    if (Array.isArray(entries)) return entries.slice(-50).filter(entry => typeof entry === "string");
  } catch { /* Storage may be disabled. */ }
  return [];
}

function record(event) {
  try {
    const entries = scaleLog().slice(-49);
    entries.push(new Date().toISOString() + " " + event.slice(0, 200));
    window.localStorage.setItem(LOG_KEY, JSON.stringify(entries));
  } catch { /* Diagnostics must never interrupt weighing. */ }
}

function matchingScalePorts(ports, info) {
  if (![info?.usbVendorId, info?.usbProductId].every(value => Number.isInteger(value) && value >= 0 && value <= 65535)) return [];
  return ports.filter(port => {
    const candidate = port.getInfo();
    return candidate.usbVendorId === info.usbVendorId && candidate.usbProductId === info.usbProductId;
  });
}

function restoreScalePort(ports) {
  try {
    const info = JSON.parse(window.localStorage.getItem(SCALE_PORT_KEY));
    const matches = matchingScalePorts(ports, info);
    return matches.length === 1 ? matches[0] : null;
  } catch {
    return null;
  }
}

function forgetScalePort() {
  try { window.localStorage.removeItem(SCALE_PORT_KEY); }
  catch { /* Manual disconnect also works when browser storage is unavailable. */ }
}

function rememberScalePort(port, ports) {
  try {
    const { usbVendorId, usbProductId } = port.getInfo();
    const info = { usbVendorId, usbProductId };
    if (matchingScalePorts(ports, info).length === 1) {
      window.localStorage.setItem(SCALE_PORT_KEY, JSON.stringify(info));
    } else {
      forgetScalePort();
    }
  } catch { /* A storage failure must not interrupt an open scale connection. */ }
}

export function useSerialScale({ onBytes, onConnect, onReading, autoConnect = false, watchdog = false, settings }) {
  const active = useRef(null);
  const selectedPort = useRef(null);
  const paused = useRef(false);
  const connectRef = useRef(null);
  const retryRef = useRef(null);
  const mounted = useRef(false);
  const readingRef = useRef(null);
  const readingVersion = useRef(0);
  const callbacks = useRef({ onBytes, onConnect, onReading });
  const [status, setStatus] = useState("disconnected");
  const [error, setError] = useState("");
  const [frameError, setFrameError] = useState("");
  const [reading, setReading] = useState(null);
  const [now, setNow] = useState(0);

  const clearReading = () => {
    readingRef.current = null;
    callbacks.current.onReading?.(null);
    readingVersion.current++;
    if (mounted.current) setReading(null);
  };

  useEffect(() => { callbacks.current = { onBytes, onConnect, onReading }; });
  useEffect(() => {
    mounted.current = true;
    if (!window.isSecureContext || !("serial" in navigator)) setStatus("unsupported");
    const refresh = setInterval(() => {
      const attempt = active.current;
      if (attempt?.watch && !attempt.cancelled) attempt.watch();
      setReading(readingRef.current);
      setNow(performance.now());
    }, 200);
    return () => {
      mounted.current = false;
      clearInterval(refresh);
      if (active.current) {
        active.current.cancelled = true;
        active.current.session?.close().catch(() => {});
      }
    };
  }, []);

  const disconnect = async () => {
    paused.current = true;
    if (autoConnect) forgetScalePort();
    const attempt = active.current;
    if (!attempt) return;
    if (watchdog) record("Diputus manual");
    attempt.cancelled = true;
    clearReading();
    setStatus("disconnecting");
    try { await attempt.session?.close(); }
    catch (cause) { if (mounted.current) setError(`Disconnect failed: ${cause.message}`); }
  };

  const connect = async (settings, authorizedPort) => {
    if (active.current || !window.isSecureContext || !("serial" in navigator)) return;
    const attempt = { cancelled: false, session: null };
    active.current = attempt;
    const current = () => mounted.current && active.current === attempt && !attempt.cancelled;
    clearReading();
    setError("");
    setFrameError("");
    setStatus("connecting");
    let failed = false, opened = false;
    try {
      const port = authorizedPort || await navigator.serial.requestPort();
      if (!current()) return;
      selectedPort.current = port;
      paused.current = false;
      attempt.port = port;
      if (watchdog) record(authorizedPort ? "Mencoba port tersimpan" : "Port dipilih manual");
      attempt.release = await claimPort(port, navigator.locks, "gas.andonPort", window);
      if (!current()) return;
      let lastByte, lastValid, warned = false, lastError = -Infinity;
      const logIssue = message => {
        if (!watchdog || performance.now() - lastError < 5000) return;
        lastError = performance.now();
        record(message);
      };
      const decode = createScaleDecoder((next) => {
        if (!current()) return;
        if (watchdog && lastValid === undefined) record("Data valid pertama");
        lastValid = next.receivedAt;
        if (readingRef.current?.raw !== next.raw) readingVersion.current++;
        readingRef.current = next;
        callbacks.current.onReading?.(next);
        setError("");
        setFrameError("");
      }, (cause) => {
        if (!current()) return;
        clearReading();
        logIssue("Parser " + cause.message);
        setFrameError(cause.message);
      });
      attempt.session = createSerialSession(port, (bytes) => {
        if (!current()) return;
        lastByte = performance.now();
        warned = false;
        decode(bytes, lastByte);
        callbacks.current.onBytes?.(bytes);
      }, (cause) => {
        if (!current()) return;
        clearReading();
        logIssue("Baca " + cause.message);
        setError(`Read failed: ${cause.message}`);
      });
      callbacks.current.onConnect?.({ ...settings, ...port.getInfo() });
      const { finished } = await attempt.session.start(settings);
      opened = true;
      if (current()) setStatus("reading");
      if (watchdog && autoConnect && current()) {
        const started = performance.now();
        record("Port terbuka");
        attempt.watch = () => {
          const now = performance.now();
          const silent = now - (lastByte ?? started);
          if (silent < 3000) return;
          if (!warned) {
            warned = true;
            clearReading();
            setFrameError("");
            setError("Tidak ada data serial selama 3 detik.");
            record(lastByte === undefined ? "Belum ada byte" : "Aliran data berhenti");
          }
          if (silent < 5000) return;
          attempt.cancelled = true;
          opened = lastValid !== undefined;
          record("Buka ulang setelah 5 detik tanpa data. Data valid terakhir " +
            (lastValid === undefined ? "belum ada" : Math.round(now - lastValid) + " ms lalu"));
          setStatus("reconnecting");
          setError("Data timbangan terhenti. Mencoba menyambung ulang.");
          void attempt.session.close().catch(() => {});
        };
      }
      if (autoConnect && current()) {
        try {
          const ports = await navigator.serial.getPorts();
          if (current()) rememberScalePort(port, ports);
        } catch { /* Keep reading if the browser cannot enumerate permissions. */ }
      }
      await finished;
      if (watchdog && current()) record("Aliran serial ditutup");
    } catch (cause) {
      if (current() && cause.name !== "NotFoundError") {
        if (watchdog) record(cause.name + " " + cause.message);
        failed = true;
        setError(`${cause.name}: ${cause.message}`);
      }
    } finally {
      attempt.release?.();
      if (active.current === attempt) {
        active.current = null;
        clearReading();
        if (mounted.current) {
          setStatus(failed ? "error" : "disconnected");
          if (!paused.current) retryRef.current?.();
        }
      }
    }
    return opened;
  };
  connectRef.current = connect;

  useEffect(() => {
    if (!autoConnect || !window.isSecureContext || !("serial" in navigator)) return;
    let stopped = false, checking = false, timer, delay = 1000;
    const serial = navigator.serial;
    const schedule = () => {
      if (stopped || paused.current || timer !== undefined) return;
      timer = setTimeout(retry, delay);
      delay = Math.min(delay * 2, 30000);
    };
    const retry = async () => {
      if (stopped || checking) return;
      clearTimeout(timer);
      timer = undefined;
      checking = true;
      try {
        if (paused.current) return;
        if (active.current) {
          delay = 1000;
          return;
        }
        const ports = await serial.getPorts();
        if (stopped || paused.current || active.current) return;
        // Only restore a prior explicit choice; permission alone may belong to Andon.
        const previous = selectedPort.current;
        const remembered = restoreScalePort(ports);
        let port = ports.find(candidate => candidate === previous);
        if (!port && remembered && (!previous || matchingScalePorts([remembered], previous.getInfo()).length)) {
          port = remembered;
        }
        if (port) {
          if (await connectRef.current(settings, port)) delay = 1000;
        }
        if (!stopped && !paused.current && !active.current && selectedPort.current) setStatus("reconnecting");
      } catch (cause) {
        if (!stopped) setError(`${cause.name}: ${cause.message}`);
      } finally {
        checking = false;
        schedule();
      }
    };
    const attached = () => {
      delay = 1000;
      void retry();
    };
    retryRef.current = () => {
      if (!checking) schedule();
    };
    const detached = (event) => {
      const attempt = active.current;
      if (paused.current || attempt?.port !== event.target) return;
      if (watchdog) record("USB terputus");
      attempt.cancelled = true;
      clearReading();
      setStatus("disconnecting");
      attempt.session?.close().catch(() => {});
      delay = 1000;
    };
    serial.addEventListener("connect", attached);
    serial.addEventListener("disconnect", detached);
    void retry();
    return () => {
      stopped = true;
      retryRef.current = null;
      clearTimeout(timer);
      serial.removeEventListener("connect", attached);
      serial.removeEventListener("disconnect", detached);
    };
  }, [autoConnect, settings, watchdog]);

  return { status, error, frameError, reading, now, connect, disconnect,
    getReadingVersion: () => readingVersion.current,
    getReading: () => active.current && !active.current.cancelled ? readingRef.current : null };
}
