"use client";

import { templateColumns } from "@/lib/scanTemplate.mjs";
import ScanFeedback from "@/components/alert/scanFeedback";
import FormRecordScanPage from "@/components/form/formRecord";
import WeightGate from "@/components/form/weightGate";
import ErrorState from "@/components/state/errorState";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useAndon } from "@/hooks/use-andon";
import Button from "@/components/common/Button";
import BtnBack from "@/components/btn/btnBack";
import { badgeClass } from "@/lib/categories";
import { PageContainer } from "@/components/layout/PageContainer";
import { Siren, Unplug, Upload, Download, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";
import dynamic from "next/dynamic";

const ProductionImport = dynamic(() => import("@/components/scanning/ProductionImport"), {
  ssr: false,
  loading: () => <span className="loading loading-spinner" role="status" aria-label="Loading" />,
});

export default function ScanProdPage() {
  const { lang = "id", t = (k, d) => d } =
    (typeof useLanguage === "function" ? useLanguage() : null) || {};
  // Id registrasi datang dari URL (/manage/scannings/scan/{id}), sama seperti
  // halaman detail & edit — bukan lagi dari sessionStorage.
  const { id: registId } = useParams();
  const andon = useAndon();
  const en = lang === "en";
  const andonLabel = {
    disconnected: en ? "Connect Andon" : "Hubungkan Andon",
    reconnecting: en ? "Retrying… Choose Andon" : "Mencoba ulang… Pilih Andon",
    connecting: en ? "Connecting Andon…" : "Menghubungkan Andon…",
    connected: en ? "Disconnect Andon" : "Putuskan Andon",
    disconnecting: en ? "Disconnecting Andon…" : "Memutuskan Andon…",
    error: en ? "Reconnect Andon" : "Hubungkan Ulang Andon",
    unsupported: en ? "Andon unavailable" : "Andon tidak tersedia",
  }[andon.status];
  const andonNotice = andon.status === "unsupported"
    ? (en ? "Andon requires Web Serial. Use Chrome or Edge over HTTPS or localhost."
          : "Andon memerlukan Web Serial. Gunakan Chrome atau Edge melalui HTTPS atau localhost.")
    : andon.error;
  const snRef = useRef(null);
  const weightGateRef = useRef(null);
  const submitRef = useRef(false);
  const [changingScale, setChangingScale] = useState(false);
  const [scaleError, setScaleError] = useState("");
  const loadVersion = useRef(0);
  const [weightSpec, setWeightSpec] = useState(null);
  const [weightCycle, setWeightCycle] = useState(0);
  const [scaleControlsTarget, setScaleControlsTarget] = useState(null);

  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [lastscan, setLastscan] = useState(null);
  const [dataResult, setDataResult] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const feedbackIdRef = useRef(0);
  const audioRef = useRef(null);

  const [bomlist, setBomlist] = useState([]);
  const [exportingTemplate, setExportingTemplate] = useState(false);
  const [templateError, setTemplateError] = useState(null);
  const importDialogRef = useRef(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importBusy, setImportBusy] = useState(false);

  const downloadTemplate = async () => {
    if (exportingTemplate) return;
    setExportingTemplate(true);
    setTemplateError(null);
    try {
      const [spreadsheet, { createScanTemplate }, { serializeScanTemplate }, { downloadWorkbook }, latest] = await Promise.all([
        import("sheetjs-style"), import("@/lib/scanTemplate.mjs"), import("@/lib/serializeScanTemplate.mjs"), import("@/components/exportExcel"),
        fetchWithAuth(`${apiBaseUrl}/rdps/scan`, { headers: { idregist: registId } }),
      ]);
      if (latest?.error || !latest?.validation || latest.total == null) throw new Error(lang === "en" ? "Failed to load the current scan progress." : "Gagal memuat progres scan terbaru.");
      const { workbook, fileName } = createScanTemplate(spreadsheet.default || spreadsheet, latest.validation, latest.bomlist, lang, latest.total);
      downloadWorkbook(workbook, fileName, serializeScanTemplate(spreadsheet.default || spreadsheet, workbook));
    } catch (error) {
      setTemplateError(error?.message || (lang === "en" ? "Failed to download template. Please try again." : "Gagal mengunduh template. Silakan coba lagi."));
    } finally {
      setExportingTemplate(false);
    }
  };

  const playSound = (audioFile, loop = true) => {
    if (typeof window === "undefined") return; // Audio only exists in the browser
    audioRef.current?.pause();
    const audio = new Audio(`/studio${audioFile}`);
    audio.loop = loop;
    audioRef.current = audio;
    audio.addEventListener("ended", () => {
      if (audioRef.current === audio) audioRef.current = null;
    });
    audio.play().catch((err) => {
      if (audioRef.current === audio) audioRef.current = null;
      console.log("Autoplay blocked:", err);
    });
  };

  const showFeedback = (type, message) => {
    if (type === "error") {
      andon.result(false);
      if (!audioRef.current?.loop) playSound("/audio/failed.mp3");
    }
    setFeedback({ id: ++feedbackIdRef.current, type, message });
  };

  const dismissFeedback = () => {
    setFeedback(null);

    // Fokus dikembalikan setelah dialog dilepas dari DOM.
    window.requestAnimationFrame(() => snRef.current?.focus());
  };

  const changeScale = async (enabled) => {
    if (loading || changingScale || submitRef.current || enabled === dataResult.use_scale) return;
    setChangingScale(true);
    setScaleError("");
    ++loadVersion.current;
    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/rdps/scale-mode`, {
        method: "PUT",
        body: JSON.stringify({ id_regist: registId, use_scale: enabled }),
      });
      if (result?.error) {
        setScaleError(result.error);
        return;
      }
      if (result?.use_scale !== enabled || Boolean(result.weight_spec) !== enabled) {
        throw new Error("Invalid scale response");
      }
      setDataResult(previous => ({ ...previous, use_scale: enabled }));
      setWeightSpec(result.weight_spec);
      setWeightCycle(value => value + 1);
    } catch {
      await fetchData();
      setScaleError(en ? "Check the current scale setting before scanning." : "Periksa status timbangan sebelum scan.");
    } finally {
      setChangingScale(false);
    }
  };

  const fetchData = async () => {
    const version = ++loadVersion.current;
    const idRegist = registId;
    const endPoint = `${apiBaseUrl}/rdps/scan`;
    try {
      // Tanpa id di URL, tidak ada registrasi yang bisa dimuat — beri tahu
      // user daripada berputar selamanya tanpa penjelasan.
      if (!idRegist) {
        setError("Pilih registrasi dulu dari halaman Scanning");
        return;
      }

      const result = await fetchWithAuth(endPoint, {
        headers: {
          "Content-Type": "application/json",
          idregist: idRegist,
        },
      });

      if (version !== loadVersion.current) return;
      if (result?.error || !result?.validation) {
        setError(result?.error || "Gagal memuat data registrasi");
        return;
      }

      setError(null);
      setDataResult(result.validation);
      setTotal(result.total);
      setLastscan(result.last);
      setBomlist(result.bomlist);
      setWeightSpec(result.weight_spec || null);
    } catch (err) {
      if (version !== loadVersion.current) return;
      console.error(err);
      setError("Gagal memuat data registrasi");
    }
  };

  useEffect(() => {
    // Halaman Upload Production (diakses lewat tombol Upload) masih membaca
    // id dari session — sinkronkan id URL ke sana agar alur itu tetap jalan.
    if (registId) sessionStorage.setItem("id_regist", registId);
    fetchData();
    snRef.current?.focus();

    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!loading && feedback?.type === "success") snRef.current?.focus();
  }, [loading, feedback]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading || changingScale || submitRef.current) return;
    setLoading(true);
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());

    if (data.sn && data.sn_carton && data.sn_carton !== data.sn) {
      showFeedback(
        "error",
        "SN CARTON tidak sama dengan SN UNIT",
      );
      setLoading(false);
      return;
    }

    // cek bomlist
    // console.log("bomlist:", bomlist);
    for (const item of bomlist) {
      for (const key in item) {
        const valueOfBomlist = item[key];
        const valueOfData = data[key];

        // console.log(
        //   `key: ${key}, valueOfBomlist: ${valueOfBomlist}, valueOfData: ${valueOfData}`,
        // );
        if (valueOfData && !valueOfData.includes(valueOfBomlist)) {
          // console.log(
          //    `tidak sesuai bomlist ${key} : ${valueOfBomlist}, valueOfData: ${valueOfData}`,
          // );
          showFeedback(
            "error",
            `tidak sesuai bomlist ${key} : ${valueOfBomlist}`,
          );
          setLoading(false);
          return;
        }
      }
    }

    let saving = false;
    try {
      submitRef.current = true;
      const measurement = weightSpec
        ? await weightGateRef.current?.measurement()
        : null;
      const endPoint = `${apiBaseUrl}/rdps/post`;
      saving = true;
      const { status, body: result } = await fetchWithAuth(
        endPoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ ...data, ...measurement }),
        },
        true,
      );

      if (status >= 500) {
        throw new Error(
          "Hasil penyimpanan belum diketahui. Periksa riwayat scan sebelum mencoba lagi.",
        );
      } else if (status >= 400) {
        showFeedback(
          "error",
          result?.error || "Scan ditolak",
        );
        setLoading(false);
      } else {
        if (!result?.data?.id)
          throw new Error("Balasan penyimpanan tidak valid");
        saving = false;
        andon.result(true);
        playSound("/audio/success.mp3", false);
        showFeedback("success", result.message || "Data scan tersimpan");
        e.target.reset();
        setWeightCycle((value) => value + 1);
        fetchData();
        setLoading(false);
      }
      setLoading(false);
    } catch (error) {
      console.log("error submit:", error);
      if (saving) {
        andon.unknown();
        setFeedback({
          id: ++feedbackIdRef.current,
          type: "unknown",
          message:
            "Hasil penyimpanan belum diketahui. Periksa riwayat scan sebelum mencoba lagi.",
        });
      } else {
        showFeedback(
          "error",
          error?.message || "Gagal menyimpan data scan",
        );
      }
      setLoading(false);
    } finally {
      submitRef.current = false;
    }
  };

  if (error) {
    return <ErrorState text={error} />;
  }

  // agar tidak terjadi data changing
  if (!dataResult || Object.keys(dataResult).length <= 0) {
    return (
      <div className="w-full h-full flex justify-center item-center">
        <span className="loading loading-spinner loading-xl"></span>
      </div>
    );
  }

  return (
    <PageContainer
      title="Scanning"
      actions={<div className="flex flex-wrap items-center gap-2">
        <BtnBack url="/manage/scannings" />
        <Button variant="secondary" icon={Download} isLoading={exportingTemplate} onClick={downloadTemplate}>
          {lang === "en" ? "Excel Template" : "Template Excel"}
        </Button>
        <Button variant="secondary" icon={Upload} onClick={() => { setImportOpen(true); importDialogRef.current?.showModal(); }}>
          {lang === "en" ? "Import Excel" : "Impor Excel"}
        </Button>
      </div>}
      fill
    >
      <div className="relative flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden">
        {templateError && <p role="alert" className="text-sm text-danger-ink">{templateError}</p>}
        <ScanFeedback
          key={feedback?.id}
          message={feedback?.message}
          onDismiss={dismissFeedback}
          type={feedback?.type}
        />

        <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-4 rounded-[28px] bg-surface-container-low px-6 py-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[1.375rem] font-bold text-on-surface">
                {dataResult?.model || "-"}
              </p>
              {dataResult?.unit_type && (
                <span className={badgeClass(dataResult.unit_type)}>
                  {dataResult.unit_type}
                </span>
              )}
              <span
                className={badgeClass(
                  dataResult?.is_rework ? "Rework" : "Production",
                )}
              >
                {dataResult?.is_rework ? "Rework" : "Production"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.875rem] text-ink-soft">
              <span>
                Line:{" "}
                <strong className="font-semibold text-on-surface">
                  {dataResult?.subline || "-"}
                </strong>
              </span>
              {dataResult?.order_number && (
                <span>
                  Batch:{" "}
                  <strong className="font-semibold text-on-surface">
                    {dataResult.order_number}
                  </strong>
                </span>
              )}
              <span>
                PO Number:{" "}
                <strong className="font-semibold text-on-surface">
                  {dataResult?.po_number || "-"}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 rounded-[16px] bg-surface-container px-4 py-2">
              <div>
                <p className="text-[0.75rem] font-medium text-ink-soft">
                  {lang === "en" ? "Last Scan" : "Scan Terakhir"}
                </p>
                <p className="font-mono text-[0.9375rem] font-semibold text-on-surface">
                  {lastscan?.sn || (lastscan && templateColumns(dataResult).map((key) => lastscan[key]).find(Boolean)) || "-"}
                </p>
              </div>
              <div className="h-8 w-px bg-outline-variant" />
              <div>
                <p className="text-[0.75rem] font-medium text-ink-soft">
                  {lang === "en" ? "Scan Progress" : "Progres Scan"}
                </p>
                <p className="text-[1.25rem] font-bold text-on-surface">
                  {total ?? 0}{" "}
                  <span className="text-[0.875rem] font-normal text-ink-soft">
                    / {dataResult?.plan ?? 0}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <fieldset disabled={loading || changingScale} className="flex items-center gap-2">
                <legend className="sr-only">{en ? "Use scale" : "Gunakan timbangan"}</legend>
                <span className="text-sm font-medium">{en ? "Scale" : "Timbangan"}</span>
                <div className="inline-flex rounded-full border border-outline-variant bg-surface p-1">
                  {[true, false].map(enabled => (
                    <label key={String(enabled)} className="cursor-pointer">
                      <input type="radio" name="use_scale" className="peer sr-only"
                        checked={dataResult.use_scale === enabled}
                        onChange={() => changeScale(enabled)} />
                      <span className="block rounded-full px-4 py-1 text-sm font-semibold text-ink-soft peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:ring-2">
                        {enabled ? "ON" : "OFF"}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Button
                variant={andon.status === "connected" ? "tonal" : "secondary"}
                size="md"
                icon={andon.status === "connected" ? Unplug : Siren}
                isLoading={andon.status === "connecting"}
                aria-pressed={andon.status === "connected"}
                title={andonLabel}
                aria-describedby={andonNotice ? "andon-notice" : undefined}
                disabled={[
                  "connecting",
                  "disconnecting",
                  "unsupported",
                ].includes(andon.status)}
                onClick={() =>
                  andon.status === "connected"
                    ? andon.disconnect()
                    : andon.connect()
                }
              >
                {andonLabel}
              </Button>
              <div
                ref={setScaleControlsTarget}
                className="pointer-events-auto"
              />
            </div>
          </div>
          {scaleError && <p role="alert" className="mt-2 text-sm text-danger-ink">{scaleError}</p>}
          {dataResult.use_scale === false && (
            <p role="status" className="mt-2 text-sm text-ink-soft">
              {en ? "Scale OFF for this registration. Check each unit manually."
                : "Timbangan OFF untuk registrasi ini. Periksa berat tiap unit secara manual."}
            </p>
          )}
          {andonNotice && (
            <p id="andon-notice" role="alert" className="mt-2 text-sm text-error">
              {andonNotice}
            </p>
          )}
        </div>

        <FormRecordScanPage
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
          snRef={snRef}
          validation={dataResult}
          lastScan={lastscan}
          register={dataResult}
          onSubmit={handleSubmit}
          loading={loading || changingScale}
          weightCheck={
            weightSpec && (
              <WeightGate
                key={`${dataResult.id}:${weightSpec.revision}`}
                registration={dataResult}
                spec={weightSpec}
                gateRef={weightGateRef}
                cycle={weightCycle}
                connectionTarget={scaleControlsTarget}
              />
            )
          }
        />
      </div>
      <dialog
        ref={importDialogRef}
        className="modal"
        aria-labelledby="import-excel-title"
        onCancel={event => { if (importBusy) event.preventDefault(); }}
        onClose={() => { setImportOpen(false); fetchData(); snRef.current?.focus(); }}
      >
        <div className="modal-box w-[calc(100%_-_2rem)] max-w-5xl max-h-[90dvh] flex flex-col overflow-hidden rounded-[28px] bg-surface-container-low p-5 sm:p-6 text-on-surface">
          <div className="mb-4 flex shrink-0 items-center justify-between gap-4 border-b border-outline-variant pb-4">
            <h2 id="import-excel-title" className="text-lg font-semibold">{lang === "en" ? "Import Excel" : "Impor Excel"}</h2>
          </div>
          {importOpen && <ProductionImport embedded registration={dataResult} onBusyChange={setImportBusy} />}
          <div className="modal-action shrink-0">
            <Button variant="secondary" icon={X} disabled={importBusy} onClick={() => importDialogRef.current?.close()}>
              {t("common.cancel", "Cancel")}
            </Button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop"><button disabled={importBusy}>{lang === "en" ? "Close" : "Tutup"}</button></form>
      </dialog>
    </PageContainer>
  );
}
