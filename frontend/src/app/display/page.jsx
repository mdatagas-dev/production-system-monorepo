"use client";

import apiBaseUrl from "@/lib/urlEndPoint";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Inter } from "next/font/google";
import BrandLogo from "@/components/common/BrandLogo";
import {
  Clock,
  Sun,
  Moon,
  Download,
  Activity,
  Layers,
  TrendingUp,
  Tv,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from "lucide-react";

const inter = Inter({ subsets: ["latin"], display: "swap" });

const POLL_MS = 15_000;
const BATCH_SIZE = 3;

async function fetchData(path, signal) {
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw new Error("Display request cancelled");
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener("abort", abort);
    const timeout = setTimeout(abort, 5000);
    try {
      const res = await fetch(apiBaseUrl + path, { cache: "no-store", signal: controller.signal });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const result = await res.json();
      if (result?.error || !Array.isArray(result?.data)) throw new Error("Invalid display data");
      return result;
    } catch (error) {
      if (signal.aborted || attempt >= 1) throw error;
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

const fetchDashboard = (line, signal) =>
  fetchData("/rdps/dashboard?keyword=" + encodeURIComponent(line), signal);

async function loadSummaries(lines, signal) {
  const visible = lines.filter(({ line, display }) => line && display !== false);
  const summaries = [];
  for (let i = 0; i < visible.length; i += BATCH_SIZE) {
    if (signal.aborted) throw new Error("Display request cancelled");
    const batch = visible.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(batch.map(({ line }) => fetchDashboard(line, signal)));
    results.forEach((result, index) => {
      const { id, line } = batch[index];
      if (result.status === "rejected") {
        summaries.push({ id, line, stale: true });
        return;
      }
      const { data } = result.value;
      summaries.push({
        id, line,
        total: data.reduce((sum, model) => sum + (Number(model?.total) || 0), 0),
        target: Math.max(0, ...data.map((model) => Number(model?.suph) || 0)),
      });
    });
  }
  return summaries;
}

const SHIFT_SLOTS = Array.from({ length: 24 }, (_, hour) => ({
  start: String(hour).padStart(2, "0") + ":00",
  end: hour === 23 ? "23:59" : String(hour + 1).padStart(2, "0") + ":00",
}));

const jakartaClockParts = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const jakartaPart = (date, type) =>
  jakartaClockParts.formatToParts(date).find((part) => part.type === type)?.value;
const jakartaHour = (date) => Number(jakartaPart(date, "hour"));
const jakartaMinute = (date) => Number(jakartaPart(date, "minute"));
const jakartaDate = (date, options) =>
  date.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", ...options });
const jakartaTime = (date, options) =>
  date.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour12: false, ...options });

const toModels = (data) =>
  (data || []).map((model) => {
    const outputCounts = {};
    (model.uph || []).forEach((record) => {
      const hour = Number(record.time) === 24 ? 0 : Number(record.time);
      const count = Number(record.record) || 0;
      if (count > 0) outputCounts[String(hour).padStart(2, "0") + ":00"] = count;
    });
    return {
      model: model.model || "—",
      target: Number(model.suph) || 0,
      totalOutput: Number(model.total) || 0,
      outputCounts,
    };
  });

const pickActiveModel = (models, now) => {
  if (!models.length) return null;
  const currentSlot = String(jakartaHour(now)).padStart(2, "0") + ":00";
  const current = models.find((model) => model.outputCounts[currentSlot] > 0);
  if (current) return current;
  const produced = models.filter((model) => Object.keys(model.outputCounts).length);
  if (!produced.length) return models[models.length - 1];
  return produced
    .slice()
    .sort((a, b) =>
      Object.keys(a.outputCounts)
        .sort()
        .pop()
        .localeCompare(Object.keys(b.outputCounts).sort().pop())
    )
    .pop();
};

const buildState = (response, line, now, lastUpdated) => {
  const models = toModels(response?.data);
  const active = pickActiveModel(models, now);
  const target = active?.target || 0;
  const currentHour = jakartaHour(now);
  const nowMinutes = currentHour * 60 + jakartaMinute(now);
  const combined = {};
  models.forEach((model) =>
    Object.entries(model.outputCounts).forEach(([slot, count]) => {
      combined[slot] = (combined[slot] || 0) + count;
    })
  );
  const rows = SHIFT_SLOTS.map((slot) => {
    const [startHour, startMinute] = slot.start.split(":").map(Number);
    const [endHour, endMinute] = slot.end.split(":").map(Number);
    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;
    const status = nowMinutes >= end ? "past" : nowMinutes >= start ? "current" : "future";
    const resultUPH = status === "future" ? null : combined[slot.start] || 0;
    const achieveRate = resultUPH !== null && target > 0 ? (resultUPH / target) * 100 : null;
    const batches =
      status === "future"
        ? []
        : models
            .map((model) => ({
              model: model.model,
              output: model.outputCounts[slot.start] || 0,
            }))
            .filter((batch) => batch.output > 0)
            .sort((a, b) => b.output - a.output);
    return { ...slot, status, targetUPH: target || null, resultUPH, achieveRate, batches };
  });
  const summaries = models.map((model) => {
    const produced = Object.keys(model.outputCounts).sort();
    const achieveAvg =
      model.target > 0 && produced.length
        ? Number(
            (
              produced.reduce(
                (sum, slot) => sum + (model.outputCounts[slot] / model.target) * 100,
                0
              ) / produced.length
            ).toFixed(1)
          )
        : null;
    return {
      ...model,
      active: active?.model === model.model,
      slotStart: produced[0] || null,
      slotEnd: produced[produced.length - 1] || null,
      achieveAvg,
    };
  });
  return {
    models: summaries,
    rows,
    currentModel: active?.model || "",
    currentLine: line,
    currentTarget: target,
    totalOutput: active?.totalOutput || 0,
    shiftTotalOutput: models.reduce((sum, model) => sum + model.totalOutput, 0),
    currentShift: currentHour >= 7 && currentHour < 16 ? "Shift 1" : "Shift 2",
    lastUpdated,
  };
};

const csvCell = (value) => '"' + String(value ?? "").replace(/"/g, '""') + '"';

function ThemeSwitcher() {
  const [theme, setTheme] = useState("light");
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    const activeTheme =
      document.documentElement.getAttribute("data-theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(activeTheme);
  }, []);

  const handleToggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  };

  if (!isMounted) return null;

  return (
    <button
      onClick={handleToggle}
      type="button"
      className="btn-touch-target flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/8 border border-outline-variant"
      title={theme === "dark" ? "Mode terang" : "Mode gelap"}
      aria-label="Toggle theme"
    >
      {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

function LinePicker({ error, lines }) {
  const lineGroups = [
    { title: "IDU", match: /\bIDU\b/i },
    { title: "ODU", match: /\bODU\b/i },
    { title: "WM", match: /\bWM\b|WASHING MACHINE/i },
  ].map((group) => ({
    ...group,
    lines: (lines || []).filter((item) => group.match.test(item.line)),
  }));

  return (
    <div className="min-h-screen bg-app text-on-surface flex flex-col">
      <header className="relative bg-surface border-b border-outline-variant px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandLogo className="w-8 h-8 flex-shrink-0" />
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-on-surface tracking-tight">GAS</span>
              <span className="text-[10px] font-semibold text-primary tracking-wider uppercase px-1.5 py-0.5 rounded bg-primary-container">
                Production
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher />
        </div>
      </header>

      <main className="w-full px-6 py-8 flex-1">
        <div className="mb-6">
          <div className="text-2xl font-bold text-on-surface tracking-tight">
            Line Produksi
          </div>
          <p className="text-sm text-on-surface-variant mt-1">
            Pilih line di bawah untuk memantau performa UPH dan pergerakan output secara langsung.
          </p>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-2xl border border-error/30 bg-error-container/20 p-6 text-center text-error">
            {error}{lines && ". Menampilkan data terakhir."}
          </div>
        )}
        {!lines && error ? null : !lines ? (
          <div className="rounded-2xl border border-outline-variant bg-surface p-12 text-center text-on-surface-variant">
            Memuat data line produksi…
          </div>
        ) : !lineGroups.some((group) => group.lines.length) ? (
          <div className="rounded-2xl border border-outline-variant bg-surface p-12 text-center text-on-surface-variant">
            Belum ada data produksi untuk shift ini.
          </div>
        ) : (
          <div className="space-y-8">
            {lineGroups.filter((group) => group.lines.length).map((group) => (
              <section key={group.title}>
                <h2 className="mb-4 text-2xl font-extrabold tracking-wide text-on-surface">{group.title}</h2>
                <div className={`grid grid-cols-1 gap-4 ${
                  group.lines.length === 1
                    ? ""
                    : group.lines.length === 2
                      ? "sm:grid-cols-2"
                      : "sm:grid-cols-2 lg:grid-cols-3"
                }`}>
            {group.lines.map((item) => {
              const stale = item.stale || Boolean(error);
              const isLive = !stale && Boolean(item.total);
              return (
                <a
                  key={item.line}
                  href={"/display/" + encodeURIComponent(item.id)}
                  className="group bg-surface border border-outline-variant rounded-2xl p-5 hover:border-primary hover:shadow-md transition-all flex flex-col justify-between min-h-40"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-2xl font-bold text-on-surface group-hover:text-primary transition-colors">
                        {item.line}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                          isLive
                            ? "bg-success/10 text-success border border-success/30"
                            : "bg-surface-container text-on-surface-variant border border-outline-variant"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isLive ? "bg-success animate-pulse" : "bg-on-surface-variant"
                          }`}
                        />
                        {stale ? (item.total == null ? "Belum tersedia" : "Data terakhir") : isLive ? "Aktif" : "Standby"}
                      </span>
                    </div>

                    <div className="my-3">
                      <div className={`${inter.className} text-4xl font-extrabold text-primary tracking-tight tabular-nums`}>
                        {item.total ?? "—"}
                        <span className="text-sm font-normal text-on-surface-variant ml-2">
                          unit shift
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-outline-variant flex items-center justify-between text-base text-on-surface-variant">
                    <span className={inter.className}>Target: {item.target || "—"}/jam</span>
                    <span className="font-semibold text-primary group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
                      Monitor →
                    </span>
                  </div>
                </a>
              );
            })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <footer className="py-4 text-center text-xs text-on-surface-variant border-t border-outline-variant bg-surface">
        Klik salah satu line untuk membuka tampilan monitor. Setiap line dapat ditampilkan pada layar monitor secara mandiri.
      </footer>
    </div>
  );
}

export default function DisplayPage() {
  const { id } = useParams();
  const searchParams = useSearchParams();
  const requestedLine = searchParams.get("line") || "";
  const [response, setResponse] = useState(null);
  const [lines, setLines] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [now, setNow] = useState(() => new Date());
  const currentRowRef = useRef(null);
  const [selectedLine, setSelectedLine] = useState("");
  const line = id ? selectedLine : requestedLine;

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let loading = false;
    setLines(null);
    setResponse(null);
    setSelectedLine("");
    setLastUpdated(null);
    setError("");

    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        let resolvedLine = requestedLine;
        if (id || !requestedLine) {
          const { data } = await fetchData("/line", signal);
          if (signal.aborted) return;
          if (id) {
            const selected = data.find((item) => String(item.id) === id && item.display !== false);
            if (!selected?.line) {
              setResponse(null);
              setSelectedLine("");
              setError("Line tidak ditemukan atau tidak ditampilkan");
              return;
            }
            resolvedLine = selected.line;
          } else {
            const summaries = await loadSummaries(data, signal);
            if (signal.aborted) return;
            setLines((previous) => summaries.map((item) => {
              if (!item.stale) return item;
              const cached = previous?.find((row) => row.id === item.id && row.line === item.line);
              return { ...cached, ...item };
            }));
          }
        }
        if (resolvedLine) {
          const result = await fetchDashboard(resolvedLine, signal);
          if (signal.aborted) return;
          setSelectedLine(resolvedLine);
          setResponse(result);
        }
        setLastUpdated(new Date());
        setError("");
      } catch {
        if (!signal.aborted) setError("Gagal memuat data dashboard");
      } finally {
        loading = false;
      }
    };
    load();
    const poll = setInterval(load, POLL_MS);
    return () => {
      controller.abort();
      clearInterval(poll);
    };
  }, [id, requestedLine]);

  const state = useMemo(
    () => buildState(response, line, now, lastUpdated),
    [response, line, now, lastUpdated]
  );

  useEffect(() => {
    currentRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [lastUpdated]);

  const downloadCsv = () => {
    if (dateFilter) {
      window.alert("Ekspor riwayat berdasarkan tanggal belum tersedia dari scanning API.");
      return;
    }
    const rows = state.rows
      .filter((row) => row.status !== "future")
      .map((row) =>
        [
          jakartaDate(now),
          state.currentLine,
          state.currentModel,
          row.start,
          row.end,
          row.status === "current" ? "LIVE" : "Selesai",
          row.batches
            .map((batch) => batch.model + " (" + batch.output + ")")
            .join(" · "),
          row.targetUPH ?? "",
          row.resultUPH ?? "",
          row.achieveRate === null ? "" : row.achieveRate.toFixed(1),
        ]
          .map(csvCell)
          .join(",")
      );
    const csv =
      "\uFEFF" +
      [
        [
          "Tanggal",
          "Line",
          "Model",
          "Slot Mulai",
          "Slot Selesai",
          "Status",
          "Batch (per jam)",
          "Target UPH",
          "Result UPH",
          "Achieve Rate (%)",
        ].join(","),
        ...rows,
      ].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download =
      "rekap_slot_" +
      jakartaDate(now).replace(/\//g, "-") +
      "_" +
      (state.currentLine || "line").replace(/\s+/g, "-") +
      ".csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const footerStatus = error
    ? "✗ " + error
    : state.lastUpdated
    ? "✓ Sumber: RDPS · " + state.currentLine + " · sinkron " + jakartaTime(state.lastUpdated)
    : "⟳ Menunggu data dari server…";

  const tableTitle = state.currentModel
    ? "Data Produksi Per Jam · " + state.currentModel
    : "Data Produksi Per Jam";

  const currentRow = state.rows.find((row) => row.status === "current");
  const currentHourlyOutput = currentRow?.resultUPH ?? 0;
  const currentHourlyRate = currentRow?.achieveRate ?? null;

  if (!line) {
    return <LinePicker error={error} lines={lines} />;
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-app text-on-surface">
      {/* Top Header */}
      <header className="bg-surface border-b border-outline-variant px-6 py-2.5 flex items-center justify-between flex-shrink-0">
        {/* Brand & Line Selector */}
        <div className="flex items-center gap-3">
          <BrandLogo className="w-8 h-8 flex-shrink-0" />
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-bold text-on-surface tracking-tight">GAS</span>
              <span className="text-[10px] font-semibold text-primary tracking-wider uppercase px-1.5 py-0.5 rounded bg-primary-container">
                Production
              </span>
            </div>
            <a
              href="/display"
              className="text-xs text-primary font-semibold hover:underline mt-1 flex items-center gap-1"
              title="Ganti Line"
            >
              <span>{state.currentLine ? `LINE: ${state.currentLine}` : "Pilih Line"}</span>
              <span className="text-[10px] text-on-surface-variant">▾</span>
            </a>
          </div>
        </div>

        {/* Center: Running Model Display */}
        <div className="text-center px-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">
            Model Berjalan
          </div>
          <div className="text-2xl lg:text-3xl font-extrabold text-primary tracking-wide uppercase font-mono">
            {state.currentModel || "— — —"}
          </div>
        </div>

        {/* Right: Status, Clock, Controls */}
        <div className="flex items-center gap-3">
          {/* Live indicator */}
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
              error
                ? "bg-error-container/30 border-error text-error"
                : "bg-success/10 border-success/30 text-success"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                error ? "bg-error" : "bg-success animate-pulse"
              }`}
            />
            <span>{error ? "Terputus" : "Live"}</span>
          </div>

          {/* Clock */}
          <div className="text-right">
            <div className="text-xl font-bold font-mono tracking-tight text-on-surface tabular-nums leading-none">
              {jakartaTime(now, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </div>
            <div className="text-[10px] text-on-surface-variant capitalize mt-0.5">
              {jakartaDate(now, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
            </div>
          </div>

          {/* Theme switcher */}
          <ThemeSwitcher />
        </div>
      </header>

      {/* Model History Chips */}
      {state.models.length > 0 && (
        <div className="flex items-center gap-2.5 px-6 pt-3 pb-1 overflow-x-auto flex-shrink-0">
          {state.models.map((model) => (
            <div
              key={model.model}
              className={`flex-shrink-0 flex items-center gap-4 px-5 py-3 rounded-xl border text-base transition-colors ${
                model.active
                  ? "bg-primary-container border-primary text-on-primary-container font-semibold"
                  : "bg-surface border-outline-variant text-on-surface-variant"
              }`}
            >
              <div className="flex flex-col">
                <span className="font-bold uppercase tracking-wide font-mono text-lg">
                  {model.model || "—"}
                </span>
                <span className={`${inter.className} text-sm opacity-80`}>
                  Target: {model.target || "—"}/jam
                </span>
              </div>
              <div className="text-right pl-2 border-l border-outline-variant/60">
                <span className="font-extrabold font-mono text-xl block leading-none">
                  {model.totalOutput}
                </span>
                <span className="text-xs uppercase font-bold tracking-wider">
                  {model.active ? "LIVE" : "Selesai"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-6 pt-3 pb-3 flex-shrink-0">
        {/* Card 1: Target UPH */}
        <div className="bg-surface border border-outline-variant rounded-xl p-5 flex items-center gap-4 shadow-xs">
          <div className="w-14 h-14 rounded-lg bg-primary-container text-primary flex items-center justify-center flex-shrink-0">
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Target UPH
            </div>
            <div className={`${inter.className} text-2xl font-extrabold tracking-tight text-on-surface tabular-nums`}>
              {state.currentTarget || "—"}
              <span className="text-xs font-normal text-on-surface-variant ml-1">unit/jam</span>
            </div>
          </div>
        </div>

        {/* Card 2: Output Jam Ini */}
        <div className="bg-surface border border-outline-variant rounded-xl p-3 flex items-center gap-3 shadow-xs">
          <div className="w-10 h-10 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center flex-shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Output Jam Ini
            </div>
            <div className={`${inter.className} text-2xl font-extrabold tracking-tight text-primary tabular-nums`}>
              {currentHourlyOutput}
              <span className="text-xs font-normal text-on-surface-variant ml-1">unit</span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Shift */}
        <div className="bg-surface border border-outline-variant rounded-xl p-3 flex items-center gap-3 shadow-xs">
          <div className="w-10 h-10 rounded-lg bg-surface-container text-on-surface flex items-center justify-center flex-shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className={`${inter.className} text-[10px] font-bold uppercase tracking-wider text-on-surface-variant`}>
              Total {state.currentShift}
            </div>
            <div className={`${inter.className} text-2xl font-extrabold tracking-tight text-on-surface tabular-nums`}>
              {state.shiftTotalOutput}
              <span className="text-xs font-normal text-on-surface-variant ml-1">unit</span>
            </div>
          </div>
        </div>

        {/* Card 4: Achievement Rate */}
        <div className="bg-surface border border-outline-variant rounded-xl p-3 flex items-center gap-3 shadow-xs">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
              currentHourlyRate === null
                ? "bg-surface-container text-on-surface-variant"
                : currentHourlyRate >= 100
                ? "bg-success/15 text-success"
                : currentHourlyRate >= 85
                ? "bg-warning/15 text-warning"
                : "bg-error/15 text-error"
            }`}
          >
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
              Capaian Jam Ini
            </div>
            <div
              className={`text-2xl font-extrabold font-mono tracking-tight tabular-nums ${
                currentHourlyRate === null
                  ? "text-on-surface-variant"
                  : currentHourlyRate >= 100
                  ? "text-success"
                  : currentHourlyRate >= 85
                  ? "text-warning"
                  : "text-error"
              }`}
            >
              {currentHourlyRate !== null ? `${currentHourlyRate.toFixed(1)}%` : "—"}
            </div>
          </div>
        </div>
      </div>

      {/* Main Hourly Table */}
      <div className="flex-1 min-h-0 mx-6 my-2 bg-surface border border-outline-variant rounded-2xl flex flex-col overflow-hidden shadow-xs">
        {/* Table top bar with Legend */}
        <div className="px-5 py-2.5 border-b border-outline-variant flex items-center justify-between flex-shrink-0 bg-surface">
          <div className="text-xs font-bold uppercase tracking-wider text-on-surface">
            {tableTitle}
          </div>
          <div className="flex items-center gap-4 text-xs text-on-surface-variant">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-primary" />
              <span>Jam Berjalan</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-success" />
              <span>≥ 100%</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-warning" />
              <span>85–99%</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-error" />
              <span>&lt; 85%</span>
            </span>
          </div>
        </div>

        {/* Table scroll container */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-10 bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="py-2.5 px-5 text-xs font-bold uppercase tracking-wider text-on-surface-variant w-[24%]">
                  Jam
                </th>
                <th className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-on-surface-variant text-center w-[16%]">
                  Target UPH
                </th>
                <th className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-on-surface-variant text-center w-[16%]">
                  Result UPH
                </th>
                <th className="py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-on-surface-variant text-center w-[16%]">
                  Achieve Rate
                </th>
                <th className="py-2.5 px-5 text-xs font-bold uppercase tracking-wider text-on-surface-variant text-center w-[28%]">
                  Progress
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {state.rows.map((row) => {
                const isCurrent = row.status === "current";
                const isFuture = row.status === "future";
                const progress =
                  row.achieveRate === null ? 0 : Math.min(row.achieveRate, 100);

                const rateColorClass =
                  row.achieveRate === null
                    ? "text-outline"
                    : row.achieveRate >= 100
                    ? "text-success"
                    : row.achieveRate >= 85
                    ? "text-warning"
                    : "text-error";

                const progressBarColor =
                  row.achieveRate === null
                    ? "bg-surface-container"
                    : row.achieveRate >= 100
                    ? "bg-success"
                    : row.achieveRate >= 85
                    ? "bg-warning"
                    : "bg-error";

                return (
                  <tr
                    key={row.start}
                    ref={isCurrent ? currentRowRef : undefined}
                    className={`transition-colors ${
                      isCurrent
                        ? "bg-primary-container/40 font-semibold"
                        : isFuture
                        ? "opacity-40 hover:opacity-80"
                        : "hover:bg-on-surface/4"
                    }`}
                  >
                    {/* Time slot */}
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-base tracking-tight ${
                            isCurrent
                              ? "font-extrabold text-primary"
                              : "text-on-surface font-semibold"
                          }`}
                        >
                          {row.start} – {row.end}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-on-primary uppercase tracking-wider animate-pulse">
                            LIVE
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Target UPH */}
                    <td className={`${inter.className} py-3 px-4 text-center text-lg font-bold text-on-surface-variant tabular-nums`}>
                      {row.targetUPH ?? "—"}
                    </td>

                    {/* Result UPH */}
                    <td
                      className={`${inter.className} py-3 px-4 text-center text-xl font-extrabold tabular-nums ${rateColorClass}`}
                    >
                      {row.resultUPH !== null ? row.resultUPH : "—"}
                    </td>

                    {/* Achieve Rate */}
                    <td
                      className={`py-3 px-4 text-center font-mono text-xl font-extrabold tabular-nums ${rateColorClass}`}
                    >
                      {row.achieveRate !== null ? `${row.achieveRate.toFixed(1)}%` : "—"}
                    </td>

                    {/* Progress Bar */}
                    <td className="py-3 px-5">
                      <div className="w-full bg-surface-container h-3.5 rounded-full overflow-hidden p-0.5 border border-outline-variant/60">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressBarColor}`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Table footer toolbar */}
        <div className="px-5 py-2.5 border-t border-outline-variant flex flex-wrap items-center justify-between gap-3 bg-surface-container-low text-xs">
          <div className="text-on-surface-variant font-medium">
            {footerStatus}
          </div>

          <div className="flex items-center gap-3">
            <div className={`${inter.className} px-2.5 py-1 rounded-lg bg-surface border border-outline-variant font-semibold text-on-surface`}>
              Shift: {state.shiftTotalOutput} unit · Model aktif: {state.totalOutput}
            </div>

            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              title="Pilih tanggal untuk ekspor riwayat"
              className="px-2.5 py-1 rounded-lg bg-surface border border-outline-variant text-on-surface font-medium focus:outline-none focus:border-primary"
            />

            <button
              onClick={downloadCsv}
              type="button"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-primary text-on-primary font-semibold hover:bg-primary-hover transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
            </button>
          </div>
        </div>
      </div>

      {/* Ticker Banner */}
      <div className="bg-primary text-on-primary py-2 overflow-hidden flex-shrink-0 flex items-center">
        <div className="whitespace-nowrap animate-ticker font-semibold text-xs tracking-widest uppercase">
          {Array(8)
            .fill("PT. GLOBAL ANUGERAH SETIA INDONESIA  ●  GROW ACHIEVE SUCCESS  ●  ")
            .join("")}
        </div>
      </div>

      {/* Ticker Keyframe Style */}
      <style jsx>{`
        @keyframes ticker {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .animate-ticker {
          display: inline-block;
          animation: ticker 35s linear infinite;
        }
      `}</style>
    </div>
  );
}
