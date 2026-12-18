"use client";

import { claimPort } from "@/lib/serial-port-lock.mjs";
import { useEffect, useRef, useState } from "react";
import { createAndon } from "@/lib/andon.mjs";

const PORT_KEY = "gas.andonPort";

// USB adapter on the workstation Nano. The handshake still verifies the firmware.
const NANO_USB = { usbVendorId: 0x1a86, usbProductId: 0x7523 };

function uniquePort(ports, info) {
  if (!Number.isInteger(info?.usbVendorId) || !Number.isInteger(info?.usbProductId)) return null;
  const matches = ports.filter(port => {
    const candidate = port.getInfo();
    return candidate.usbVendorId === info.usbVendorId && candidate.usbProductId === info.usbProductId;
  });
  return matches.length === 1 ? matches[0] : null;
}

function disableAutoConnect() {
  try { window.localStorage.setItem(PORT_KEY, "false"); }
  catch { /* Storage is optional for manual connections. */ }
}

export function useAndon() {
  const active = useRef(null);
  const connectRef = useRef(null);
  const retry = useRef(null);
  const selected = useRef(null);
  const paused = useRef(false);
  const mounted = useRef(false);
  const [status, setStatus] = useState("disconnected");
  const [state, setState] = useState("IDLE");
  const [error, setError] = useState("");

  const finish = async (attempt, off = false) => {
    if (attempt.closing) return attempt.closing;
    attempt.failed = true;
    attempt.closing = (async () => {
      try { await attempt.controller?.close(off); }
      finally {
        attempt.release?.();
        if (active.current === attempt) active.current = null;
      }
    })();
    return attempt.closing;
  };

  const connect = async (savedPort) => {
    if (active.current || !window.isSecureContext || !("serial" in navigator)) return;
    const attempt = {};
    active.current = attempt;
    const current = () => mounted.current && active.current === attempt && !attempt.failed;
    setStatus("connecting");
    setError("");
    const fail = async cause => {
      if (!current()) return;
      const cancelled = cause.name === "NotFoundError" && !attempt.port;
      setStatus(cancelled ? "disconnected" : "error");
      if (!cancelled) setError(cause.message);
      await finish(attempt);
      if (mounted.current && !active.current && (savedPort || selected.current)) retry.current?.();
    };
    attempt.fail = fail;
    try {
      attempt.port = savedPort || await navigator.serial.requestPort();
      if (!current()) return;
      const release = await claimPort(attempt.port, navigator.locks, "gas.scalePort", window);
      if (!current()) { release(); return; }
      attempt.release = release;
      attempt.controller = createAndon(attempt.port, {
        onState(next) { if (current()) setState(next); },
        onError: fail,
      });
      await attempt.controller.start();
      if (!current()) return;
      selected.current = attempt.port;
      paused.current = false;
      setStatus("connected");
      if (!savedPort) {
        disableAutoConnect();
        try {
          const ports = await navigator.serial.getPorts();
          const { usbVendorId, usbProductId } = attempt.port.getInfo();
          const info = { usbVendorId, usbProductId };
          if (current() && uniquePort(ports, info) === attempt.port) {
            window.localStorage.setItem(PORT_KEY, JSON.stringify(info));
          }
        } catch { /* Keep the verified connection even without storage. */ }
      }
    } catch (cause) {
      await fail(cause);
    }
  };

  connectRef.current = connect;

  useEffect(() => {
    mounted.current = true;
    if (!window.isSecureContext || !navigator.serial) setStatus("unsupported");
    let cancelled = false, timer, delay = 1000;
    function schedule() {
      if (cancelled || paused.current || active.current || timer !== undefined) return;
      setStatus("reconnecting");
      timer = setTimeout(restore, delay);
      delay = Math.min(delay * 2, 30000);
    }
    retry.current = schedule;
    async function restore() {
      clearTimeout(timer);
      timer = undefined;
      if (cancelled || paused.current || active.current || !window.isSecureContext || !navigator.serial) return;
      try {
        const ports = await navigator.serial.getPorts();
        if (cancelled || paused.current || active.current) return;
        const previous = selected.current;
        let port = ports.find(candidate => candidate === previous);
        if (!port) {
          const saved = window.localStorage.getItem(PORT_KEY);
          const info = saved === null ? NANO_USB : JSON.parse(saved);
          port = uniquePort(ports, info);
          if (previous && uniquePort([previous], info) !== previous) return;
        }
        if (!port) {
          if (previous) schedule();
          return;
        }
        let scale;
        try { scale = JSON.parse(window.localStorage.getItem("gas.scalePort")); }
        catch { /* Same-object reconnect can work without storage. */ }
        if (uniquePort(ports, scale) === port) return;
        await connectRef.current(port);
        if (active.current && !active.current.failed) delay = 1000;
      } catch {
        if (selected.current) schedule();
      }
    }
    const attached = () => { delay = 1000; return restore(); };
    navigator.serial?.addEventListener("connect", attached);
    void restore();
    const detached = event => {
      const attempt = active.current;
      if (attempt?.port === event.target) void attempt.fail(new Error("Andon terputus"));
    };
    navigator.serial?.addEventListener("disconnect", detached);
    return () => {
      cancelled = true;
      retry.current = null;
      clearTimeout(timer);
      navigator.serial?.removeEventListener("connect", attached);
      mounted.current = false;
      navigator.serial?.removeEventListener("disconnect", detached);
      const attempt = active.current;
      active.current = null;
      if (attempt) void finish(attempt, true);
    };
  }, []);

  const disconnect = async () => {
    paused.current = true;
    selected.current = null;
    disableAutoConnect();
    const attempt = active.current;
    if (attempt) {
      setStatus("disconnecting");
      await finish(attempt, true);
    }
    if (mounted.current && !active.current) setStatus("disconnected");
  };

  return { status, state, error, connect: () => connect(), disconnect,
    result: (passed) => active.current?.controller?.result(passed),
    unknown: () => active.current?.controller?.unknown(),
  };
}
