"use client";

import Button from "@/components/common/Button";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Scale, Unplug } from "lucide-react";
import { useSerialScale } from "@/hooks/use-serial-scale";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useLanguage } from "@/hooks/useLanguage";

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
  const scale = useSerialScale({ autoConnect: true, settings: scaleSettings });
  const verified = useRef(null);
  const pending = useRef(null);
  const generation = useRef(0);
  const connected = scale.status === "reading";
  const connecting = ["connecting", "reconnecting"].includes(scale.status);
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
          ? "Reconnecting…"
          : "Menyambung ulang…"
        : lang === "en"
          ? "Connect scale"
          : "Hubungkan timbangan";
  const current = () => {
    const reading = scale.getReading();
    if (
      document.hidden ||
      scale.status !== "reading" ||
      !reading ||
      !reading.stable ||
      performance.now() - reading.receivedAt > spec.freshness_ms
    )
      return null;
    return reading;
  };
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
    generation.current++;
    verified.current = null;
    pending.current = null;
  }, [cycle]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        generation.current++;
        verified.current = null;
        pending.current = null;
      }
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  gateRef.current = {
    async measurement() {
      const reading = current();
      if (!reading) {
        throw new Error(
          "Tunggu berat stabil dan terbaru sebelum Submit.",
        );
      }
      const version = scale.getReadingVersion();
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
              measurement: {
                raw: reading.raw,
                age_ms: performance.now() - reading.receivedAt,
              },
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
      const latest = current();
      if (
        !latest ||
        generation.current !== attemptGeneration ||
        version !== scale.getReadingVersion() ||
        !(Date.now() - Date.parse(check.created_at) <= 60000) ||
        latest.value !== Number(check.measured_kg) ||
        latest.value < spec.min ||
        latest.value > spec.max
      ) {
        throw new Error(
          "Berat berubah atau tidak lagi valid. Tunggu berat stabil, lalu Submit ulang.",
        );
      }
      verified.current = check;
      return {
        weight_check_id: check.id,
        measurement: {
          raw: latest.raw,
          age_ms: performance.now() - latest.receivedAt,
        },
      };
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
