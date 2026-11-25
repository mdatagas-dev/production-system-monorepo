"use client";

import Button from "@/components/common/Button";
import { CONTROL_BASE, CONTROL_SIZE, controlBorder } from "@/components/common/Input";
import Select from "@/components/common/Select";

import { useEffect, useRef, useState } from "react";
import { useSerialScale } from "@/hooks/use-serial-scale";
import { scaleReadingState } from "@/lib/scale-parser.mjs";
import { PageContainer } from "@/components/layout/PageContainer";

const escapeBytes = (bytes) =>
  Array.from(bytes, (byte) =>
    byte >= 32 && byte <= 126
      ? String.fromCharCode(byte)
      : `\\x${byte.toString(16).padStart(2, "0")}`,
  ).join("");

export default function SerialDebugPage() {
  const entriesRef = useRef([]);
  const pausedRef = useRef(false);
  const [freshnessMs, setFreshnessMs] = useState(1000);
  const [paused, setPaused] = useState(false);
  const [available, setAvailable] = useState(null);
  const [error, setError] = useState("");
  const [log, setLog] = useState([]);
  const [secure, setSecure] = useState(null);
  const [notice, setNotice] = useState("");
  const [captureSettings, setCaptureSettings] = useState(null);
  const [settings, setSettings] = useState({
    baudRate: 9600,
    dataBits: 8,
    stopBits: 1,
    parity: "none",
    flowControl: "none",
  });

  const scale = useSerialScale({
    onBytes(value) {
      if (pausedRef.current) return;
      const bytes = Array.from(value);
      entriesRef.current.push({
        time: new Date().toISOString(),
        text: escapeBytes(bytes),
        hex: bytes.map((byte) => byte.toString(16).padStart(2, "0")).join(" "),
      });
      if (entriesRef.current.length > 100000) entriesRef.current.shift();
    },
    onConnect(info) {
      entriesRef.current = [];
      pausedRef.current = false;
      setPaused(false);
      setLog([]);
      setNotice("");
      setError("");
      setCaptureSettings(info);
    },
  });
  const { reading, now, frameError } = scale;
  const status = scale.status[0].toUpperCase() + scale.status.slice(1);
  const canConnect = ["disconnected", "error"].includes(scale.status);

  useEffect(() => {
    setSecure(window.isSecureContext);
    setAvailable(window.isSecureContext && "serial" in navigator);
    // ponytail: retain 100,000 chunks; stream to disk if longer sessions are needed.
    const refresh = setInterval(() => {
      setLog(entriesRef.current.slice(-100));
    }, 250);
    return () => {
      clearInterval(refresh);
    };
  }, []);

  const logText = () => JSON.stringify({
    exportedAt: new Date().toISOString(),
    browser: navigator.userAgent,
    settings: captureSettings,
    entries: entriesRef.current,
  }, null, 2);

  const copyLog = async () => {
    try {
      await navigator.clipboard.writeText(logText());
      setNotice("Log copied.");
    } catch {
      setError("Clipboard unavailable. Use Export Log instead.");
    }
  };

  const exportLog = () => {
    const url = URL.createObjectURL(new Blob([logText()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `scale-serial-${new Date().toISOString().replaceAll(":", "-")}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <PageContainer title="Scale serial diagnostics">
      <p>Connect the USB serial adapter and capture the scale&apos;s raw output here. This page does not save readings.</p>
      <p>Secure context: {secure === null ? "Checking" : secure ? "Yes" : "No"}. Web Serial: {available === null ? "Checking" : available ? "Available" : "Unavailable"}.</p>
      <p>Use the scale manual&apos;s settings; 9600/8/N/1 is only the initial selection. Logs retain the latest 100,000 reads (about 10 minutes at the previously observed rate); only the latest 100 appear below. Duration varies with incoming data. Pause capture before exporting a condition. Incoming bytes during pause are discarded; Resume starts a new capture.</p>
      {available === false && (
        <p role="alert" className="text-red-700">
          Web Serial is unavailable. Use a supported browser on a trusted HTTPS page or localhost.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          ["Baud rate", "baudRate", [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200]],
          ["Data bits", "dataBits", [7, 8]],
          ["Stop bits", "stopBits", [1, 2]],
          ["Parity", "parity", ["none", "even", "odd"]],
          ["Flow control", "flowControl", ["none", "hardware"]],
        ].map(([label, key, options]) => (
          <Select
            key={key}
            label={label}
            value={String(settings[key])}
            disabled={!canConnect}
            onChange={(event) => setSettings((current) => ({
              ...current,
              [key]: typeof options[0] === "number" ? Number(event.target.value) : event.target.value,
            }))}
          >
            {options.map((option) => (
              <option key={option} value={String(option)}>{option}</option>
            ))}
          </Select>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => scale.connect(settings)} disabled={!available || !canConnect}>Connect</Button>
        <Button variant="secondary" onClick={scale.disconnect} disabled={!["Reading", "Connecting"].includes(status)}>Disconnect</Button>
        <Button variant="secondary" disabled={status !== "Reading"} onClick={() => {
          if (pausedRef.current) {
            entriesRef.current = [];
            setLog([]);
          }
          pausedRef.current = !pausedRef.current;
          setPaused(pausedRef.current);
          setLog(entriesRef.current.slice(-100));
        }}>{paused ? "Resume (new capture)" : "Pause capture"}</Button>
        <span role="status">{status}</span>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {scale.error && <p role="alert" className="text-red-700">{scale.error}</p>}
      {notice && <p role="status">{notice}</p>}
      <section className="space-y-2" aria-label="Decoded scale weight">
        <h2 className="text-xl font-bold">TBS-15CC live weight</h2>
        <p className="text-3xl font-mono tabular-nums">{status === "Reading" && reading ? `${reading.value.toFixed(4)} kg` : "—"}</p>
        <p role="status">{scaleReadingState(reading, status === "Reading", now, freshnessMs)}{reading && status === "Reading" ? ` · Net · Age ${Math.max(0, now - reading.receivedAt).toFixed(0)} ms` : ""}</p>
        <label className="flex flex-wrap items-center gap-2">
          Stale after (ms)
          <input className={`w-32 ${CONTROL_BASE} ${CONTROL_SIZE.md} ${controlBorder(false)}`} style={{ borderRadius: "5px" }} type="number" min="100" max="10000" step="100" value={freshnessMs} onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 100 && value <= 10000) setFreshnessMs(value);
          }} />
        </label>
        <p>Diagnostic only. Signed net kg frames supported; freshness defaults to 1 second pending plant validation. Stable means settled, not product PASS. Pausing raw capture does not pause live weight.</p>
        {frameError && <p role="alert" className="text-red-700">{frameError}</p>}
      </section>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="font-bold">Raw bytes ({entriesRef.current.length.toLocaleString()} reads retained{paused ? ", paused" : ""})</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={copyLog} disabled={!log.length}>Copy Log</Button>
          <Button variant="secondary" size="sm" onClick={exportLog} disabled={!log.length}>Export Log</Button>
          <Button variant="secondary" size="sm" onClick={() => { entriesRef.current = []; setLog([]); setNotice(""); }} disabled={!log.length}>Clear Log</Button>
        </div>
      </div>
      <div className="h-96 overflow-auto rounded border p-3 font-mono text-xs" aria-label="Serial output">
        {!log.length && <p>No bytes received. Connect the scale using its documented serial settings.</p>}
        {log.slice(-100).map((entry, index) => (
          <div key={index} className="mb-2 break-all">
            <span>{entry.time} </span><span>{entry.text}</span>
            <div className="text-gray-500">{entry.hex}</div>
          </div>
        ))}
      </div>
    </PageContainer>
  );
}
