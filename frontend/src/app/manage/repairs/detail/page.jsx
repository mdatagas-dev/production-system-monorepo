"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import BtnBack from "@/components/btn/btnBack";
import DataTable from "@/components/DataTable";
import ErrorState from "@/components/state/errorState";
import { PageContainer } from "@/components/layout/PageContainer";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { formatJakartaDateTime } from "@/lib/dateTime";
export default function RepairDetailPage() {
  const params = useSearchParams(); const model = params.get("model") || "";
  const [rows, setRows] = useState([]); const [error, setError] = useState(""); const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!model) { setError("Model tidak ditemukan"); setLoading(false); return; }
    fetchWithAuth(`${apiBaseUrl}/repair?model=${encodeURIComponent(model)}`).then((result) => {
      if (result.error || !Array.isArray(result.data)) throw new Error(result.error || "Gagal memuat data repair");
      setRows(result.data);
    }).catch((err) => setError(err.message || "Gagal memuat data repair")).finally(() => setLoading(false));
  }, [model]);
  if (error) return <ErrorState text={error} />;
  const columns = [
    { key: "index", label: "No", sortable: false, render: (_, __, ___, index) => index + 1 },
    { key: "created_at", label: "Timestamp", render: (value) => formatJakartaDateTime(value) },
    { key: "model", label: "Model" }, { key: "batch", label: "Batch", filterable: true }, { key: "po_number", label: "PO Number" },
    { key: "barcode", label: "SN" }, { key: "boardcode", label: "Board Code" }, { key: "itemcode", label: "Item Code" },
    { key: "defectcode", label: "Defect Code", filterable: true }, { key: "defectreason", label: "Defect Reason" },
  ];
  return <PageContainer title={`Repair — ${model}`} actions={<BtnBack url="/manage/repairs" />}><DataTable columns={columns} data={rows} isLoading={loading} rowKey="id" allowSort={false} /></PageContainer>;
}
