"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download } from "lucide-react";
import DataTable from "@/components/DataTable";
import Button from "@/components/common/Button";
import Toast from "@/components/alert/toast";
import ErrorState from "@/components/state/errorState";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";
import { displayModel } from "@/lib/categories";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";

export default function DataScanClient() {
  const { lang, t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const limit = Number(searchParams.get("limit")) || 10;
  const keyword = searchParams.get("keyword") || "";
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [exportingIndex, setExportingIndex] = useState(null);
  const [exportError, setExportError] = useState(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(limit), keyword });
    fetchWithAuth(`${apiBaseUrl}/rdps/total-po-scan?${params}`, { cache: "no-store" })
      .then((data) => {
        if (!active) return;
        if (data?.error || !Array.isArray(data?.data)) {
          setError(data?.error || (lang === "en" ? "Failed to load scan data" : "Gagal memuat data scan"));
          return;
        }
        setError(null);
        setResult(data);
      })
      .catch(() => { if (active) setError(lang === "en" ? "Failed to load scan data" : "Gagal memuat data scan"); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [page, limit, keyword, lang]);

  const navigate = (overrides) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit), keyword, ...overrides });
    router.push(`?${params}`);
  };

  const exportScan = async (row) => {
    if (exportingIndex !== null) return;
    setExportingIndex(row.index);
    setExportError(null);
    try {
      const params = new URLSearchParams();
      for (const key of ["model", "unit_type", "order_number", "po_number", "subline"]) params.set(key, row[key] ?? "");
      const data = await fetchWithAuth(`${apiBaseUrl}/rdps/export-scan-history?${params}`, { cache: "no-store" });
      if (data?.error || !Array.isArray(data?.data) || data.data.length === 0) {
        throw new Error(data?.error || (lang === "en" ? "No scan data to export" : "Tidak ada data scan untuk diekspor"));
      }
      const filename = [row.order_number, row.model, row.subline].map(value => String(value ?? "").trim()).filter(Boolean).join("_").replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_");
      const { default: exportToExcel } = await import("@/components/exportExcel");
      exportToExcel(data.data, `${filename || "scan-history"}.xlsx`);
    } catch (failure) {
      setExportError(failure instanceof Error ? failure.message : (lang === "en" ? "Failed to export scan data" : "Gagal mengekspor data scan"));
    } finally {
      setExportingIndex(null);
    }
  };

  const columns = [
    { key: "index", label: "No" },
    { key: "model", label: "Model", render: (value, row) => displayModel(value, row.unit_type) },
    { key: "order_number", label: "Order Number" },
    { key: "po_number", label: "PO Number" },
    { key: "subline", label: "Line" },
    { key: "countsubline", label: "Total" },
    { key: "actions", label: t("common.action", "Aksi"), align: "right", render: (_, row) => (
      <Button variant="secondary" size="sm" icon={Download} iconOnly isLoading={exportingIndex === row.index} disabled={exportingIndex !== null} onClick={() => exportScan(row)}>
        {lang === "en" ? "Export" : "Ekspor"}
      </Button>
    ) },
  ];

  return (
    <PageContainer title="Data Scan">
      {exportError && <Toast key={exportError} text={exportError} type="error" duration={6000} />}
      {error ? <ErrorState text={error} /> : <DataTable columns={columns} data={result?.data ?? []} rowKey="index" isLoading={isLoading} allowSort={false}
        searchValue={keyword} onSearchChange={(value) => navigate({ keyword: value, page: "1" })}
        currentPage={page} totalPages={Number(result?.totalPages) || 1} totalItems={Number(result?.total) || 0}
        itemsPerPage={limit} onPageChange={(value) => navigate({ page: String(value) })} onItemsPerPageChange={(value) => navigate({ limit: String(value), page: "1" })}
      />}
    </PageContainer>
  );
}
