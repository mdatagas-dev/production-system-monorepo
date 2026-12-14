"use client";

import { useEffect, useRef, useState } from "react";
import { createAndon } from "@/lib/andon.mjs";

const PORT_KEY = "gas.andonPort";

function uniquePort(ports, info) {
  if (!Number.isInteger(info?.usbVendorId) || !Number.isInteger(info?.usbProductId)) return null;
  const matches = ports.filter(port => {
    const candidate = port.getInfo();
    return candidate.usbVendorId === info.usbVendorId && candidate.usbProductId === info.usbProductId;
  });
  return matches.length === 1 ? matches[0] : null;
}

function forgetPort() {
  try { window.sessionStorage.removeItem(PORT_KEY); }
  catch { /* Storage is optional for manual connections. */ }
}

export function useAndon() {
  const active = useRef(null);
  const mounted = useRef(false);
  const [status, setStatus] = useState("disconnected");
  const [state, setState] = useState("IDLE");
  const [error, setError] = useState("");

  const connect = async (savedPort) => {
    if (active.current || !window.isSecureContext || !("serial" in navigator)) return;
    const attempt = {};
    active.current = attempt;
    const current = () => mounted.current && active.current === attempt;
    setStatus("connecting");
    setError("");
    try {
      attempt.port = savedPort || await navigator.serial.requestPort();
      if (!current()) return;
      attempt.controller = createAndon(attempt.port, {
        onState(next) { if (current()) setState(next); },
        onError(cause) {
          if (!current()) return;
          attempt.failed = true;
          setStatus("error");
          setError(`${cause.message}. Periksa USB, lalu hubungkan ulang.`);
          void attempt.controller.close(false).then(() => {
            if (active.current === attempt) active.current = null;
          });
        },
      });
      await attempt.controller.start();
      if (!current() || attempt.failed) return;
      setStatus("connected");
      if (!savedPort) {
        forgetPort();
        try {
          const ports = await navigator.serial.getPorts();
          const { usbVendorId, usbProductId } = attempt.port.getInfo();
          const info = { usbVendorId, usbProductId };
          if (current() && !attempt.failed && uniquePort(ports, info) === attempt.port) {
            window.sessionStorage.setItem(PORT_KEY, JSON.stringify(info));
          }
        } catch { /* Keep the verified connection even without storage. */ }
      }
    } catch (cause) {
      if (current()) {
        setStatus(cause.name === "NotFoundError" ? "disconnected" : "error");
        if (cause.name !== "NotFoundError") setError(`${cause.message}. Pilih port Arduino, bukan timbangan.`);
      }
      await attempt.controller?.close(false);
      if (active.current === attempt) active.current = null;
    }
  };

  useEffect(() => {
    mounted.current = true;
    if (!window.isSecureContext || !("serial" in navigator)) setStatus("unsupported");
    let cancelled = false;
    async function restore() {
      if (!window.isSecureContext || !navigator.serial) return;
      try {
        const info = JSON.parse(window.sessionStorage.getItem(PORT_KEY));
        if (!info) return;
        const port = uniquePort(await navigator.serial.getPorts(), info);
        if (!cancelled && port) await connect(port);
      } catch { /* Manual selection remains available. */ }
    }
    void restore();
    const detached = (event) => {
      const attempt = active.current;
      if (attempt?.port !== event.target) return;
      attempt.failed = true;
      setStatus("error");
      setError("Andon terputus. Periksa USB, lalu hubungkan ulang.");
      void attempt.controller?.close(false).then(() => {
        if (active.current === attempt) active.current = null;
      });
    };
    navigator.serial?.addEventListener("disconnect", detached);
    return () => {
      cancelled = true;
      mounted.current = false;
      navigator.serial?.removeEventListener("disconnect", detached);
      const attempt = active.current;
      active.current = null;
      void attempt?.controller?.close();
    };
  }, []);

  const disconnect = async () => {
    forgetPort();
    const attempt = active.current;
    if (!attempt) return;
    attempt.failed = true;
    setStatus("disconnecting");
    await attempt.controller?.close();
    if (active.current === attempt) {
      active.current = null;
      if (mounted.current) setStatus("disconnected");
    }
  };

  return { status, state, error, connect: () => connect(), disconnect,
    result: (passed) => active.current?.controller?.result(passed),
    acknowledge: () => active.current?.controller?.acknowledge(),
    unknown: () => active.current?.controller?.unknown(),
  };
}
