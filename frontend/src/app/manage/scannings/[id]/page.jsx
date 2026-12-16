"use client";
import BtnBack from "@/components/btn/btnBack";
import { PageContainer } from "@/components/layout/PageContainer";
import ErrorState from "@/components/state/errorState";
import { badgeClass } from "@/lib/categories";
import { formatJakartaDateTime } from "@/lib/dateTime";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";

export default function DetailRegistScanPage() {
  const { id: registscanID } = useParams();
  const [dataResult, setDataResult] = useState(null);
  const [error, setError] = useState(null);
  const { t, lang } = useLanguage();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const result = await fetchWithAuth(
          `${apiBaseUrl}/registscan?keyword=${registscanID}`,
        );

        if (result?.error || !Array.isArray(result?.data)) {
          setError(result?.error || "Gagal memuat detail registrasi");
          return;
        }

        if (result.data.length === 0) {
          setError("Data registrasi tidak ditemukan");
          return;
        }

        setError(null);
        setDataResult(result.data[0]);
      } catch (err) {
        console.error(err);
        setError("Gagal memuat detail registrasi");
      }
    };
    fetchData();
  }, [registscanID]);

  if (error) {
    return <ErrorState text={error} />;
  }

  if (!dataResult) {
    return (
      <div className="w-full h-full flex justify-center items-center">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  const item = dataResult;
  const modeLabel = item.is_rework ? "Rework" : "Production";

  const infoFields = [
    { label: lang === "en" ? "Time" : "Waktu", value: formatJakartaDateTime(item.timestamps) },
    { label: "Line", value: item.subline },
    {
      label: lang === "en" ? "Scale" : "Timbangan",
      value: item.use_scale
        ? (lang === "en" ? "Enabled" : "Aktif")
        : (lang === "en" ? "Disabled" : "Nonaktif"),
    },
    { label: "Order Number / Batch", value: item.order_number },
    { label: "PO Number", value: item.po_number },
    { label: "Shift", value: item.shift },
    { label: t("common.plan", "Rencana"), value: item.plan ?? 0 },
    { label: "Total Scan", value: item.total ?? 0 },
  ];

  const componentFields = [
    { label: "Serial Number (SN)", value: item.sn },
    { label: "Motor", value: item.sn_motor },
    { label: "PCB IDU (IDU)", value: item.pcb_idu },
    { label: "PCB ODU / Portable", value: item.pcb_odu },
    { label: "PCB WM", value: item.pcb_wm },
    { label: "Frame PCB", value: item.frame_pcb },
    { label: t("common.accessories", "Aksesoris"), value: item.sn_accessories },
    { label: t("common.carton", "Karton"), value: item.sn_carton },
  ];

  return (
    <PageContainer
      title="Detail Scanning"
      actions={<BtnBack url="/manage/scannings" />}
    >
      <div className="flex w-full flex-col gap-6 rounded-[28px] bg-surface-container-low p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-surface-container p-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[1.5rem] font-bold text-on-surface">
                {item.model || "-"}
              </h2>
              {item.unit_type && (
                <span className={badgeClass(item.unit_type)}>
                  {item.unit_type}
                </span>
              )}
              <span className={badgeClass(modeLabel)}>{modeLabel}</span>
            </div>
            <p className="text-[0.875rem] text-ink-soft">
              {formatJakartaDateTime(item.timestamps)}
            </p>
          </div>

          <div className="flex items-center gap-4 rounded-[12px] bg-surface-container-lowest px-4 py-2.5">
            <div>
              <p className="text-[0.75rem] font-medium text-ink-soft">
                {t("common.progressScan", "Progres Scan")}
              </p>
              <p className="text-[1.25rem] font-bold text-on-surface">
                {item.total ?? 0}{" "}
                <span className="text-[0.875rem] font-normal text-ink-soft">
                  / {item.plan ?? 0}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {infoFields.map((field) => (
            <div key={field.label}>
              <p className="text-[0.875rem] font-semibold text-ink-soft">
                {field.label}
              </p>
              <p className="text-[1rem] font-medium text-on-surface">
                {field.value === null ||
                field.value === undefined ||
                field.value === ""
                  ? "-"
                  : field.value}
              </p>
            </div>
          ))}
        </div>

        <div className="border-t border-outline-variant pt-5">
          <h3 className="mb-4 text-[0.875rem] font-semibold uppercase tracking-wide text-ink-soft">
            {lang === "en" ? "Barcode / Component Specification" : "Spesifikasi Barcode / Komponen"}
            <span className="sr-only">Spesifikasi Barcode / Komponen</span>
          </h3>
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {componentFields.map((field) => (
              <div
                key={field.label}
                className="flex flex-col gap-1 rounded-[16px] bg-surface-container p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[0.8125rem] font-semibold text-ink-soft">
                    {field.label}
                  </p>
                  {field.value && (
                    <span className="rounded-[6px] bg-secondary-container px-2 py-0.5 text-[0.75rem] font-medium text-on-secondary-container">
                      {field.value.length} char
                    </span>
                  )}
                </div>
                <p className="break-all font-mono text-[0.9375rem] font-medium text-on-surface">
                  {field.value || "-"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
