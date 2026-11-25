"use client";

import BtnBack from "@/components/btn/btnBack";
import ErrorState from "@/components/state/errorState";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { formatJakartaDateTime } from "@/lib/dateTime";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

export default function DetailBomlistPage() {
  const { lang, t } = useLanguage();
  const [dataResult, setDataResult] = useState(null);
  const [error, setError] = useState(null);
  const params = useParams();
  const id = params.id;

  const endPoint = `${apiBaseUrl}/bomlist?keyword=${id}`;
  const fetchData = async () => {
    try {
      const result = await fetchWithAuth(endPoint);

      // Sebelumnya kegagalan membuat dataResult undefined, lalu halaman ini
      // crash di dataResult.map() / spinner-nya tidak pernah dirender.
      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat detail bomlist");
        return;
      }

      setError(null);
      setDataResult(result.data);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat detail bomlist");
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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

  if (dataResult.length === 0) {
    return (
      <div className="w-full h-full flex flex-col gap-2 justify-center items-center">
        <p className="font-semibold">Data bomlist tidak ditemukan</p>
        <BtnBack url={`/master/bomlists`} />
      </div>
    );
  }

  var field = {};
  dataResult.map((item) => {
    field = [
      {
        label: lang === "en" ? "Time" : "Waktu",
        value: formatJakartaDateTime(item.timestamps),
      },
      {
        label: "Model",
        value: item.model,
      },
      {
        label: "Order Number",
        value: item.order_number,
      },
      {
        label: "PO Number",
        value: item.po_number,
      },
      {
        label: "Serial number",
        value: item.sn,
      },
      {
        label: "PCB IDU",
        value: item.pcb_idu,
      },
      {
        label: "PCB ODU / PORTABLE",
        value: item.pcb_odu,
      },
      {
        label: "PCB WM",
        value: item.pcb_wm,
      },
      {
        label: "FRAME PCB",
        value: item.frame_pcb,
      },
      {
        label: "SN Motor",
        value: item.sn_motor,
      },
      {
        label: t("common.accessories", "Aksesoris"),
        value: item.sn_accessories,
      },
      {
        label: t("common.carton", "Karton"),
        value: item.sn_carton,
      },
    ];
  });
  return (
    <PageContainer title="Detail Bomlist" actions={<BtnBack url="/master/bomlists" />}>
      <div className="w-full grid grid-cols-2 gap-4 rounded-[28px] bg-surface-container-low p-6">
        {dataResult.length >= 1 ? (
          field.map((item, index) => {
            return (
              <div key={index}>
                <p className="text-[0.875rem] font-semibold text-ink-soft">
                  {item.label}
                </p>
                <p className="text-[16px]">{item.value ? item.value : "-"}</p>
              </div>
            );
          })
        ) : (
          <div>Data Kosong </div>
        )}
      </div>
    </PageContainer>
  );
}
