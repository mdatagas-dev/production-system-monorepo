"use client";

import Button from "@/components/common/Button";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Scale, Unplug } from "lucide-react";
import { scaleLog, useSerialScale } from "@/hooks/use-serial-scale";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useLanguage } from "@/hooks/useLanguage";

const windowMs = 2000;

const scaleSettings = {
  baudRate: 9600,
  dataBits: 8,
  stopBits: 1,
  parity: "none",
  flowControl: "none",
};

export default function WeightGate({
  registration,
  spec,
  gateRef,
  cycle,
  connectionTarget,
}) {
  const { lang = "id" } =
    (typeof useLanguage === "function" ? useLanguage() : null) || {};
  const [logs, setLogs] = useState([]);
  const verified = useRef(null);
  const pending = useRef(null);
  const generation = useRef(0);
  const samples = useRef([]);
  const locked = useRef(null);
  const lastFrame = useRef(null);
  const live = (now) => lastFrame.current !== null && now - lastFrame.current < windowMs;
  const reset = () => {
    locked.current = null;
    lastFrame.current = null;
    samples.current = [];
    generation.current++;
    verified.current = null;
    pending.current = null;
  };
  const scale = useSerialScale({
    autoConnect: true,
    watchdog: true,
    settings: scaleSettings,
    onReading(frame) {
      if (!frame || frame.value <= spec.min * 0.1 || document.hidden) {
        reset();
        return;
      }
      if (!live(frame.receivedAt)) reset();
      lastFrame.current = frame.receivedAt;
      if (locked.current) return;
      const last = samples.current.at(-1);
      if (last && frame.receivedAt - last.receivedAt < 200) return;
      samples.current = [...samples.current.slice(-9), frame];
      const valid = validSamples(frame.receivedAt);
      if (valid.length === 3) {
        // Freeze the evidence at qualification. Later frames only confirm continuity.
        locked.current = {
          reading: frame,
          measurement: {
            raw: frame.raw,
            age_ms: 0,
            previous: valid.slice(0, 2).map(({ raw, receivedAt }) => ({
              raw, age_ms: frame.receivedAt - receivedAt,
            })),
          },
        };
      }
    },
  });
  const connected = scale.status === "reading";
  const connecting = scale.status === "connecting";
  // Port terbuka ≠ data masuk; gagal parse/frame harus terlihat di card.
  const serialIssue = scale.frameError || scale.error;
  const connectionLabel = connected
    ? lang === "en"
      ? "Disconnect scale"
      : "Putuskan timbangan"
    : scale.status === "connecting"
      ? lang === "en"
        ? "Connecting…"
        : "Menghubungkan…"
      : scale.status === "reconnecting"
        ? lang === "en"
          ? "Retrying… Choose scale"
          : "Mencoba ulang… Pilih timbangan"
        : lang === "en"
          ? "Connect scale"
          : "Hubungkan timbangan";
  const validSamples = (now) => samples.current.filter(
    (frame) => now - frame.receivedAt < windowMs &&
      frame.value >= spec.min && frame.value <= spec.max,
  ).slice(-3);
  const now = performance.now();
  const snapshot = connected && live(now) ? locked.current : null;
  const count = snapshot ? 3 : connected ? validSamples(now).length : 0;
  const unit = spec.unit || "kg";
  // Tolerance tidak dikirim backend; turunan dari rentang batas (lihat docs/history).
  const round4 = (value) => Math.round(Number(value) * 10000) / 10000;
  const tolerance = round4((Number(spec.max) - Number(spec.min)) / 2);
  const limits = [
    { key: "min", label: lang === "en" ? "Minimum" : "Minimum", value: round4(spec.min) },
    { key: "max", label: lang === "en" ? "Maximum" : "Maksimum", value: round4(spec.max) },
    { key: "tolerance", label: lang === "en" ? "Tolerance" : "Toleransi", value: tolerance },
    {
      key: "current",
      label: lang === "en" ? "Current weight" : "Berat saat ini",
      value: scale.reading ? scale.reading.value.toFixed(4) : "—",
      live: true,
    },
  ];
  useEffect(() => {
    reset();
    return reset;
  }, [cycle]);
  useEffect(() => {
    document.addEventListener("visibilitychange", reset);
    return () => document.removeEventListener("visibilitychange", reset);
  }, []);
  gateRef.current = {
    async measurement() {
      if (!connected || document.hidden || !scale.getReading() || !live(performance.now())) {
        reset();
        throw new Error(lang === "en"
          ? "No recent load reading. Check the scale and item."
          : "Belum ada data beban terbaru. Periksa timbangan dan barang.");
      }
      if (!locked.current) {
        throw new Error(lang === "en"
          ? "Wait for 3 in-range samples to lock the weight."
          : "Tunggu 3 sampel dalam batas untuk mengunci berat.");
      }
      const { reading, measurement } = locked.current;
      const version = reading.receivedAt;
      const attemptGeneration = generation.current;
      let check = verified.current;
      if (
        !check ||
        check.readingVersion !== version ||
        !(Date.now() - Date.parse(check.created_at) <= 60000)
      ) {
        if (!pending.current || pending.current.version !== version) {
          pending.current = {
            version,
            request: {
              id_regist: registration.id,
              request_id: crypto.randomUUID(),
              measurement,
            },
          };
        }
        let result;
        try {
          result = await fetchWithAuth(`${apiBaseUrl}/rdps/weight-check`, {
            method: "POST",
            body: JSON.stringify(pending.current.request),
          });
        } catch {
          throw new Error(
            "Hasil penimbangan belum diketahui. Klik Submit lagi untuk mengulangi permintaan yang sama.",
          );
        }
        pending.current = null;
        if (result?.error) throw new Error(result.error);
        if (result?.data?.verdict !== "PASS")
          throw new Error("Berat di luar batas. Timbang ulang sebelum Submit.");
        check = { ...result.data, readingVersion: version };
      }
      if (
        generation.current !== attemptGeneration || document.hidden ||
        !scale.getReading() || !live(performance.now()) ||
        !(Date.now() - Date.parse(check.created_at) <= 60000) ||
        reading.value !== Number(check.measured_kg)
      ) {
        throw new Error("Penimbangan tidak lagi valid. Silakan Submit ulang.");
      }
      verified.current = check;
      return { weight_check_id: check.id, measurement };
    },
  };

  return (
    <>
      {connectionTarget &&
        createPortal(
          <Button
            variant={connected ? "tonal" : "secondary"}
            size="md"
            icon={connected ? Unplug : Scale}
            isLoading={connecting}
            aria-pressed={connected}
            disabled={
              !["disconnected", "error", "reading", "reconnecting"].includes(scale.status)
            }
            title={scale.error || connectionLabel}
            onClick={() => {
              if (connected) {
                scale.disconnect();
                return;
              }
              scale.connect(scaleSettings);
            }}
          >
            {connectionLabel}
          </Button>,
          connectionTarget,
        )}
      <section
        className="col-span-full rounded-[20px] border border-line bg-surface p-4 sm:p-5"
        aria-label={lang === "en" ? "Weight check" : "Cek berat"}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-ink-soft">
              {lang === "en" ? "Weight Check" : "Cek Berat"}
            </p>
            <p
              className="font-mono text-[2.5rem] font-bold leading-none text-on-surface"
              role="status"
            >
              {scale.reading
                ? `${scale.reading.value.toFixed(4)} ${unit}`
                : connected
                  ? lang === "en"
                    ? "Waiting for data"
                    : "Menunggu data timbangan"
                  : lang === "en"
                    ? "Waiting for scale"
                    : "Menunggu timbangan"}
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              {lang === "en" ? "Valid samples" : "Sampel valid"} {count}/3
              {count === 3 && (lang === "en" ? " · Ready to save" : " · Siap disimpan")}
            </p>
            {snapshot && (
              <p className="mt-1 font-semibold text-primary-ink">
                {lang === "en" ? "Locked weight" : "Berat terkunci"} {snapshot.reading.value.toFixed(4)} {unit}
              </p>
            )}
            {serialIssue ? (
              <p role="alert" className="mt-2 text-sm text-danger-ink">
                {serialIssue}
              </p>
            ) : connected && !scale.reading ? (
              <p className="mt-2 text-sm text-ink-soft">
                {lang === "en"
                  ? "Port is open, but no valid weight frame has arrived."
                  : "Port terbuka, tapi belum ada data berat valid yang diterima."}
              </p>
            ) : null}
            <details className="mt-2 text-xs text-ink-soft" onToggle={event => {
              if (event.currentTarget.open) setLogs(scaleLog().reverse());
            }}>
              <summary className="cursor-pointer">{lang === "en" ? "Scale log (UTC)" : "Log timbangan (UTC)"}</summary>
              <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-all">{logs.join("\n")}</pre>
            </details>
          </div>
          <dl className="flex flex-wrap gap-2">
            {limits.map((limit) => (
              <div
                key={limit.key}
                className={`rounded-full border px-4 py-2 ${
                  limit.live
                    ? "border-primary-ink bg-primary-soft"
                    : "border-line bg-surface-container"
                }`}
              >
                <dt className="text-xs text-ink-soft">{limit.label}</dt>
                <dd className="font-mono text-base font-semibold text-on-surface">
                  {limit.value}
                  {limit.value === "—" ? "" : ` ${unit}`}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
