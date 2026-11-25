"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Activity,
  Layers,
  TrendingUp,
  Clock,
  RefreshCw,
  Tv,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  BarChart2,
} from "lucide-react";
import ErrorState from "@/components/state/errorState";
import Button from "@/components/common/Button";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

const TIME_SLOTS = [
  { label: "07:00 - 08:00", hour: 7, shift: "Shift 1" },
  { label: "08:00 - 09:00", hour: 8, shift: "Shift 1" },
  { label: "09:00 - 10:00", hour: 9, shift: "Shift 1" },
  { label: "10:00 - 11:00", hour: 10, shift: "Shift 1" },
  { label: "11:00 - 12:00", hour: 11, shift: "Shift 1" },
  { label: "12:00 - 13:00", hour: 12, shift: "Shift 1" },
  { label: "13:00 - 14:00", hour: 13, shift: "Shift 1" },
  { label: "14:00 - 15:00", hour: 14, shift: "Shift 1" },
  { label: "15:00 - 16:00", hour: 15, shift: "Shift 1" },
  { label: "16:00 - 17:00", hour: 16, shift: "Shift 2" },
  { label: "17:00 - 18:00", hour: 17, shift: "Shift 2" },
  { label: "18:00 - 19:00", hour: 18, shift: "Shift 2" },
  { label: "19:00 - 20:00", hour: 19, shift: "Shift 2" },
  { label: "20:00 - 21:00", hour: 20, shift: "Shift 2" },
  { label: "21:00 - 22:00", hour: 21, shift: "Shift 2" },
  { label: "22:00 - 23:00", hour: 22, shift: "Shift 2" },
  { label: "23:00 - 00:00", hour: 23, shift: "Shift 2" },
  { label: "00:00 - 01:00", hour: 0, shift: "Shift 2" },
  { label: "01:00 - 02:00", hour: 1, shift: "Shift 2" },
  { label: "02:00 - 03:00", hour: 2, shift: "Shift 2" },
  { label: "03:00 - 04:00", hour: 3, shift: "Shift 2" },
  { label: "04:00 - 05:00", hour: 4, shift: "Shift 2" },
  { label: "05:00 - 06:00", hour: 5, shift: "Shift 2" },
  { label: "06:00 - 07:00", hour: 6, shift: "Shift 2" },
];

function getJakartaHour() {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      hour: "numeric",
      hour12: false,
    }).formatToParts(new Date());
    return Number(parts.find((p) => p.type === "hour")?.value) % 24;
  } catch {
    return new Date().getHours();
  }
}

export default function DashboardPage() {
  const { t, lang } = useLanguage();
  const [dataResult, setDataResult] = useState(null);
  const [error, setError] = useState(null);
  const [subline, setSubline] = useState("LINE 1 ASSY INPUT");
  const [isLoading, setIsLoading] = useState(true);
  const [shiftFilter, setShiftFilter] = useState("all");
  const [, startTransition] = useTransition();

  const currentHour = getJakartaHour();
  const currentSlotIndex =
    currentHour >= 7 ? currentHour - 7 : 17 + currentHour;
  const currentShift =
    currentHour >= 7 && currentHour < 16 ? "Shift 1" : "Shift 2";

  const loadData = async (targetSubline) => {
    setIsLoading(true);
    try {
      const endPoint = `${apiBaseUrl}/rdps/dashboard?keyword=${encodeURIComponent(
        targetSubline || "",
      )}`;
      const result = await fetchWithAuth(endPoint);

      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat data dashboard");
        return;
      }

      setError(null);
      setDataResult(result);

      if (!targetSubline && result.subline?.length > 0) {
        setSubline(result.subline[0].subline);
      }
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data dashboard");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(subline);
    const interval = setInterval(() => {
      loadData(subline);
    }, 60000);
    return () => clearInterval(interval);
  }, [subline]);

  if (error) {
    return <ErrorState text={error} />;
  }

  const models = dataResult?.data ?? [];
  const sublines = dataResult?.subline ?? [];

  // Hitung total akumulasi dan metrik statistik
  const totalLineOutput = models.reduce(
    (acc, m) => acc + (Number(m.total) || 0),
    0,
  );

  // Target UPH Line (maksimal suph dari model yang berjalan atau rata-rata)
  const lineTargetPerHr =
    models.length > 0
      ? Math.max(...models.map((m) => Number(m.suph) || 0))
      : 0;

  // Jam operasional yang sudah berjalan dalam shift saat ini
  const elapsedShiftHours =
    currentShift === "Shift 1"
      ? Math.max(1, Math.min(currentSlotIndex + 1, 9))
      : currentSlotIndex >= 9
      ? Math.max(1, currentSlotIndex - 9 + 1)
      : Math.max(1, currentSlotIndex + 16);

  const shiftTargetTotal = lineTargetPerHr * elapsedShiftHours;
  const lineEfficiency =
    shiftTargetTotal > 0
      ? Math.round((totalLineOutput / shiftTargetTotal) * 100)
      : 0;

  const currentHourOutput = models.reduce((acc, m) => {
    if (currentSlotIndex >= 0 && m.uph?.[currentSlotIndex]) {
      return acc + (Number(m.uph[currentSlotIndex].record) || 0);
    }
    return acc;
  }, 0);

  const avgUphActual =
    elapsedShiftHours > 0 ? Math.round(totalLineOutput / elapsedShiftHours) : 0;

  // Hitung data per slot: total per jam, running cumulative total, rate pencapaian
  let runningCumulative = 0;
  const slotMetrics = TIME_SLOTS.map((slot, i) => {
    const isPast = i < currentSlotIndex;
    const isCurrent = i === currentSlotIndex;
    const isFuture = i > currentSlotIndex;
    const isCurrentShift = slot.shift === currentShift;

    const hourlyTotal = models.reduce((sum, m) => {
      return sum + (Number(m.uph?.[i]?.record) || 0);
    }, 0);

    if (!isFuture) {
      runningCumulative += hourlyTotal;
    }

    const hourlyTarget = lineTargetPerHr || 0;
    const hasTarget = hourlyTarget > 0;
    const achieveRate = hasTarget
      ? Math.round((hourlyTotal / hourlyTarget) * 100)
      : null;

    return {
      ...slot,
      hourlyTotal,
      hourlyTarget,
      achieveRate,
      cumulative:
        !isFuture && (runningCumulative > 0 || isCurrent)
          ? runningCumulative
          : null,
      isPast,
      isCurrent,
      isFuture,
      isCurrentShift,
    };
  });

  const displayedSlots =
    shiftFilter === "shift"
      ? slotMetrics.filter((s) => s.shift === currentShift)
      : slotMetrics;

  return (
    <PageContainer
      title="Dashboard"
      actions={
        <div className="flex items-center gap-2">
          <Button
            href="/display"
            target="_blank"
            rel="noopener noreferrer"
            variant="secondary"
            size="sm"
            icon={Tv}
          >
            TV Display
          </Button>
          <Button
            variant="tonal"
            size="sm"
            icon={RefreshCw}
            isLoading={isLoading}
            onClick={() => loadData(subline)}
          >
            Refresh
          </Button>
        </div>
      }
    >
      {/* KPI Statistic Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
        {/* Total Output */}
        <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">{t("dashboard.totalOutput", "Total Output")}</p>
            <p className="text-2xl font-bold text-ink">
              {totalLineOutput.toLocaleString()}
            </p>
            <p className="text-[11px] text-ink-muted mt-0.5">
              {lang === "en" ? "Cumulative " : "Akumulasi "} {currentShift}
            </p>
          </div>
        </div>

        {/* Target Shift */}
        <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">{lang === "en" ? "Shift Target" : "Target Shift"}</p>
            <p className="text-2xl font-bold text-ink">
              {shiftTargetTotal > 0 ? shiftTargetTotal.toLocaleString() : "-"}
            </p>
            <p className="text-[11px] text-ink-muted mt-0.5">
              {elapsedShiftHours} {lang === "en" ? "hrs" : "jam"} × {lineTargetPerHr} UPH
            </p>
          </div>
        </div>

        {/* Efisiensi Line */}
        <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex items-center gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              shiftTargetTotal > 0
                ? lineEfficiency >= 100
                  ? "bg-emerald-500/10 text-emerald-600"
                  : lineEfficiency >= 85
                  ? "bg-amber-500/10 text-amber-600"
                  : "bg-rose-500/10 text-rose-600"
                : "bg-surface-container-high text-ink-muted"
            }`}
          >
            <BarChart2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">{lang === "en" ? "Line Achievement" : "Pencapaian Line"}</p>
            <p
              className={`text-2xl font-bold ${
                shiftTargetTotal > 0
                  ? lineEfficiency >= 100
                    ? "text-emerald-600"
                    : lineEfficiency >= 85
                    ? "text-amber-600"
                    : "text-rose-600"
                  : "text-ink-muted"
              }`}
            >
              {shiftTargetTotal > 0 ? `${lineEfficiency}%` : "-"}
            </p>
            <p className="text-[11px] text-ink-muted mt-0.5">
              {shiftTargetTotal > 0
                ? lineEfficiency >= 100
                  ? "On Target"
                  : lineEfficiency >= 85
                  ? (lang === "en" ? "Near Target" : "Mendekati")
                  : (lang === "en" ? "Below Target" : "Di Bawah Target")
                : "Standby"}
            </p>
          </div>
        </div>

        {/* Output Jam Ini */}
        <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">{t("dashboard.currentHourOutput", "Output Jam Ini")}</p>
            <p className="text-2xl font-bold text-emerald-600">
              {currentHourOutput.toLocaleString()}
            </p>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Target: {lineTargetPerHr > 0 ? lineTargetPerHr : "-"}
            </p>
          </div>
        </div>

        {/* Model Berjalan */}
        <div className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tertiary/10 text-tertiary">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted">{t("dashboard.runningModel", "Model Berjalan")}</p>
            <p className="text-2xl font-bold text-ink">{models.length}</p>
            <p className="text-[11px] text-ink-muted mt-0.5">
              {lang === "en" ? "Avg UPH: " : "Rata UPH: "}{avgUphActual.toLocaleString()}{lang === "en" ? "/hr" : "/jam"}
            </p>
          </div>
        </div>
      </div>

      {/* Subline Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {sublines.length > 0 ? (
          sublines.map((item, idx) => {
            const isActive = subline === item.subline;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  startTransition(() => {
                    setSubline(item.subline);
                  });
                }}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-high text-on-surface hover:bg-surface-container-highest"
                }`}
              >
                {item.subline}
              </button>
            );
          })
        ) : (
          <span className="text-xs text-ink-muted">Memuat daftar line...</span>
        )}
      </div>

      {/* Breakdown Statistik per Model */}
      {models.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {models.map((model, idx) => {
            const total = Number(model.total) || 0;
            const target = Number(model.suph) || 0;
            const share =
              totalLineOutput > 0
                ? Math.round((total / totalLineOutput) * 100)
                : 0;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-surface-container-low p-4 border border-outline-variant/30 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-ink truncate">
                      {model.model}
                    </h3>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Target UPH: {target > 0 ? target : "-"} unit/jam
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                    {share}% Total
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-ink-muted">Total Output:</span>
                    <span className="font-bold text-base text-ink">
                      {total.toLocaleString()} unit
                    </span>
                  </div>
                  {/* Progress share bar */}
                  <div className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden mt-1.5">
                    <div
                      className="bg-primary h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(share, 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Production UPH Matrix Table with Total & Statistics per Row */}
      <div className="rounded-3xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm flex flex-col gap-3 min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-ink">
              {t("dashboard.hourlyMonitor", "Monitor Produksi per Jam")}
            </h2>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-surface-container-high text-on-surface">
              {subline}
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded bg-primary/10 text-primary">
              {currentShift}
            </span>
            {/* Filter 24 Jam vs Shift */}
            <div className="flex items-center gap-1 rounded-lg bg-surface-container-high p-0.5 ml-1">
              <button
                type="button"
                onClick={() => setShiftFilter("all")}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-all ${
                  shiftFilter === "all"
                    ? "bg-surface-container-lowest text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {lang === "en" ? "24 Hours" : "24 Jam"}
              </button>
              <button
                type="button"
                onClick={() => setShiftFilter("shift")}
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium transition-all ${
                  shiftFilter === "shift"
                    ? "bg-surface-container-lowest text-ink shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {currentShift} {lang === "en" ? "Only" : "Saja"}
              </button>
            </div>
          </div>
          <span className="text-xs text-ink-muted">
            {lang === "en" ? "Auto-refresh every 60s" : "Auto-refresh setiap 60 detik"}
          </span>
        </div>

        <div className="w-full overflow-auto rounded-2xl border border-outline-variant/30 max-h-[60vh]">
          <table className="w-full text-left text-xs border-separate border-spacing-0">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-30 bg-surface-container-high px-4 py-3 font-semibold text-ink border-b border-r border-outline-variant/30 min-w-[140px]">
                  {lang === "en" ? "Hour" : "Jam"}
                </th>

                {/* Kolom Tiap Model */}
                {models.length > 0 ? (
                  models.map((item, index) => (
                    <th
                      key={index}
                      className="sticky top-0 z-20 bg-surface-container-high px-4 py-3 font-semibold text-ink border-b border-outline-variant/30 text-right min-w-[150px]"
                    >
                      <div className="font-bold text-sm text-ink truncate">
                        {item.model}
                      </div>
                      <div className="flex items-center justify-end gap-1.5 mt-0.5 text-[11px] font-normal text-ink-muted">
                        <span>Target: {item.suph ?? "-"}</span>
                        <span>•</span>
                        <span className="font-semibold text-primary">
                          Total: {item.total}
                        </span>
                      </div>
                    </th>
                  ))
                ) : (
                  <th className="sticky top-0 z-20 bg-surface-container-high px-4 py-3 text-ink-muted border-b border-outline-variant/30">
                    {lang === "en" ? "No active models" : "Tidak ada model aktif"}
                  </th>
                )}

                {/* Kolom Total / Jam */}
                <th className="sticky top-0 z-20 bg-surface-container-high px-4 py-3 font-bold text-ink border-b border-outline-variant/30 text-right min-w-[110px]">
                  {lang === "en" ? "Total / Hr" : "Total / Jam"}
                </th>

                {/* Kolom Akumulasi (Running Total) */}
                <th className="sticky top-0 z-20 bg-surface-container-high px-4 py-3 font-bold text-ink border-b border-outline-variant/30 text-right min-w-[120px]">
                  {lang === "en" ? "Cumulative" : "Akumulasi"}
                </th>

                {/* Kolom % Pencapaian */}
                <th className="sticky top-0 z-20 bg-surface-container-high px-4 py-3 font-bold text-ink border-b border-outline-variant/30 text-right min-w-[100px]">
                  {lang === "en" ? "Achievement" : "Pencapaian"}
                </th>

                {/* Kolom Status */}
                <th className="sticky top-0 z-20 bg-surface-container-high px-4 py-3 font-bold text-ink border-b border-outline-variant/30 text-center min-w-[110px]">
                  {t("common.status", "Status")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10 text-on-surface">
              {displayedSlots.map((slot) => {
                const timeIndex = TIME_SLOTS.findIndex((s) => s.label === slot.label);
                const {
                  hourlyTotal,
                  hourlyTarget,
                  achieveRate,
                  cumulative,
                  isCurrent,
                  isFuture,
                  isCurrentShift,
                } = slot;

                return (
                  <tr
                    key={slot.label}
                    className={`transition-colors ${
                      isCurrent
                        ? "bg-primary/8 font-semibold text-primary"
                        : "hover:bg-surface-container-low"
                    }`}
                  >
                    {/* Kolom Jam */}
                    <td
                      className={`sticky left-0 z-10 px-4 py-2.5 font-medium whitespace-nowrap border-b border-r border-outline-variant/20 ${
                        isCurrent
                          ? "bg-primary/12 text-primary font-bold"
                          : "bg-surface-container-lowest text-ink-muted"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {isCurrent && (
                          <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                        )}
                        <span>{slot.label}</span>
                      </div>
                    </td>

                    {/* Output tiap model */}
                    {models.length > 0 ? (
                      models.map((model, modelIndex) => {
                        const count = Number(model.uph?.[timeIndex]?.record) || 0;
                        return (
                          <td
                            key={modelIndex}
                            className="px-4 py-2.5 text-right font-mono border-b border-outline-variant/10"
                          >
                            <span
                              className={
                                count > 0
                                  ? isCurrent
                                    ? "font-bold text-primary"
                                    : "font-semibold text-ink"
                                  : "text-ink-muted/40"
                              }
                            >
                              {count > 0 ? count.toLocaleString() : "-"}
                            </span>
                          </td>
                        );
                      })
                    ) : (
                      <td className="px-4 py-2.5 text-ink-muted border-b border-outline-variant/10">-</td>
                    )}

                    {/* Kolom Total per Jam */}
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-ink border-b border-outline-variant/10">
                      {isFuture ? (
                        <span className="text-ink-muted/30">-</span>
                      ) : hourlyTotal > 0 ? (
                        hourlyTotal.toLocaleString()
                      ) : (
                        <span className="text-ink-muted/40">0</span>
                      )}
                    </td>

                    {/* Kolom Akumulasi Berjalan */}
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-secondary border-b border-outline-variant/10">
                      {cumulative !== null ? (
                        cumulative.toLocaleString()
                      ) : (
                        <span className="text-ink-muted/30">-</span>
                      )}
                    </td>

                    {/* Kolom % Pencapaian */}
                    <td className="px-4 py-2.5 text-right font-mono border-b border-outline-variant/10">
                      {achieveRate !== null ? (
                        <span
                          className={`font-bold ${
                            achieveRate >= 100
                              ? "text-emerald-600"
                              : achieveRate >= 85
                              ? "text-amber-600"
                              : "text-rose-600"
                          }`}
                        >
                          {achieveRate}%
                        </span>
                      ) : (
                        <span className="text-ink-muted/30">-</span>
                      )}
                    </td>

                    {/* Kolom Status Badge */}
                    <td className="px-4 py-2.5 text-center border-b border-outline-variant/10">
                      {isFuture ? (
                        <span className="text-[10px] text-ink-muted/50">
                          Pending
                        </span>
                      ) : isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-ping" />
                          Live
                        </span>
                      ) : !isCurrentShift && hourlyTotal === 0 ? (
                        <span className="text-[10px] text-ink-muted/40">
                          {slot.shift}
                        </span>
                      ) : hourlyTarget > 0 ? (
                        achieveRate >= 100 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600">
                            <CheckCircle2 className="h-3 w-3" />
                            Tercapai
                          </span>
                        ) : achieveRate >= 85 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">
                            <AlertTriangle className="h-3 w-3" />
                            Mendekati
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600">
                            <XCircle className="h-3 w-3" />
                            Kurang
                          </span>
                        )
                      ) : hourlyTotal > 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600">
                          <CheckCircle2 className="h-3 w-3" />
                          Tercapai
                        </span>
                      ) : (
                        <span className="text-[11px] text-ink-muted/40">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Total Footer */}
            {models.length > 0 && (
              <tfoot>
                <tr>
                  <td className="sticky bottom-0 left-0 z-30 bg-surface-container-low px-4 py-3 font-bold border-t-2 border-r border-outline-variant/40">
                    Grand Total
                  </td>
                  {models.map((model, idx) => (
                    <td
                      key={idx}
                      className="sticky bottom-0 z-20 bg-surface-container-low px-4 py-3 text-right font-mono font-bold text-ink border-t-2 border-outline-variant/40"
                    >
                      {Number(model.total || 0).toLocaleString()}
                    </td>
                  ))}
                  <td className="sticky bottom-0 z-20 bg-surface-container-low px-4 py-3 text-right font-mono font-extrabold text-primary text-sm border-t-2 border-outline-variant/40">
                    {totalLineOutput.toLocaleString()}
                  </td>
                  <td className="sticky bottom-0 z-20 bg-surface-container-low px-4 py-3 text-right font-mono font-bold text-secondary border-t-2 border-outline-variant/40">
                    {totalLineOutput.toLocaleString()}
                  </td>
                  <td className="sticky bottom-0 z-20 bg-surface-container-low px-4 py-3 text-right font-mono font-bold text-primary border-t-2 border-outline-variant/40">
                    {shiftTargetTotal > 0 ? `${lineEfficiency}%` : "-"}
                  </td>
                  <td className="sticky bottom-0 z-20 bg-surface-container-low px-4 py-3 text-center text-xs text-ink-muted border-t-2 border-outline-variant/40">
                    {shiftTargetTotal > 0
                      ? lineEfficiency >= 100
                        ? "Tercapai"
                        : "Evaluasi"
                      : "-"}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </PageContainer>
  );
}
