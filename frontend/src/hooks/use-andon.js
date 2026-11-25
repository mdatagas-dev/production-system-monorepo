"use client";

import { useEffect, useRef, useState } from "react";
import { createAndon } from "@/lib/andon.mjs";

export function useAndon() {
  const active = useRef(null);
  const mounted = useRef(false);
  const [status, setStatus] = useState("disconnected");
  const [state, setState] = useState("IDLE");
  const [error, setError] = useState("");

  useEffect(() => {
    mounted.current = true;
    if (!window.isSecureContext || !("serial" in navigator)) setStatus("unsupported");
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
      mounted.current = false;
      navigator.serial?.removeEventListener("disconnect", detached);
      const attempt = active.current;
      active.current = null;
      void attempt?.controller?.close();
    };
  }, []);

  const connect = async () => {
    if (active.current || !window.isSecureContext || !("serial" in navigator)) return;
    const attempt = {};
    active.current = attempt;
    const current = () => mounted.current && active.current === attempt;
    setStatus("connecting");
    setError("");
    try {
      // Always choose explicitly: the other authorized port may be a scale.
      attempt.port = await navigator.serial.requestPort();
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
      if (current() && !attempt.failed) setStatus("connected");
    } catch (cause) {
      if (current()) {
        setStatus(cause.name === "NotFoundError" ? "disconnected" : "error");
        if (cause.name !== "NotFoundError") setError(`${cause.message}. Pilih port Arduino, bukan timbangan.`);
      }
      await attempt.controller?.close(false);
      if (active.current === attempt) active.current = null;
    }
  };

  const disconnect = async () => {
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

  return { status, state, error, connect, disconnect,
    result: (passed) => active.current?.controller?.result(passed),
    acknowledge: () => active.current?.controller?.acknowledge(),
    unknown: () => active.current?.controller?.unknown(),
  };
}
