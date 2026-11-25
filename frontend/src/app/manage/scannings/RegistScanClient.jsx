"use client";
import AlertSuccess from "@/components/alert/success";
import ErrorState from "@/components/state/errorState";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDetail from "@/components/btn/btnDetail";
import BtnEdit from "@/components/btn/btnEdit";
import DataTable from "@/components/DataTable";
import Button from "@/components/common/Button";
import { ScanBarcode, History, Download } from "lucide-react";
import fetchWithAuth from "@/lib/fetchWithAuth";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import apiBaseUrl from "@/lib/urlEndPoint";
import { badgeClass, displayModel } from "@/lib/categories";
import { formatJakartaDateTime } from "@/lib/dateTime";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";
import Toast from "@/components/alert/toast";
import { userRole } from "@/lib/userRoles.mjs";

let cachedRegist = null;

export default function RegistScanClient() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [dataRegist, setDataRegist] = useState(cachedRegist?.data || []);
  const [modelOptions, setModelOptions] = useState([]);
  const [lineOptions, setLineOptions] = useState([]);
  const [totalItems, setTotalItems] = useState(cachedRegist?.total || 0);
  const [totalPages, setTotalPages] = useState(cachedRegist?.totalPages || 1);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [isLoading, setIsLoading] = useState(!cachedRegist);
  const [isExportOnly, setIsExportOnly] = useState(null);
  const [exportingId, setExportingId] = useState(null);
  const [exportError, setExportError] = useState(null);

  useEffect(() => {
    try {
      setIsExportOnly(userRole(JSON.parse(localStorage.getItem("user"))) === "qc");
    } catch {
      setIsExportOnly(true);
    }
  }, []);

  const searchParams = useSearchParams();
  const alert = searchParams.get("alert");
  const keyword = searchParams.get("keyword") || "";
  const page = searchParams.get("page") || 1;
  const limit = searchParams.get("limit") || 10;
  const isRework = searchParams.get("is_rework") || "";
  const modelFilter = searchParams.get("model") || "";
  const unitTypeFilter = searchParams.get("unit_type") || "";
  const sublineFilter = searchParams.get("subline") || "";

  const buildUrl = (overrides = {}) => {
    const next = {
      keyword,
      page,
      limit,
      is_rework: isRework,
      model: modelFilter,
      unit_type: unitTypeFilter,
      subline: sublineFilter,
      ...overrides,
    };
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== "" && v !== null && v !== undefined) qs.set(k, String(v));
    }
    return `?${qs.toString()}`;
  };

  useEffect(() => {
    Promise.all([
      fetchWithAuth(`${apiBaseUrl}/model?limit=999`),
      fetchWithAuth(`${apiBaseUrl}/line`),
    ])
      .then(([modelsRes, linesRes]) => {
        if (Array.isArray(modelsRes?.data)) {
          setModelOptions(
            [
              ...new Set(
                modelsRes.data
                  .map((m) => displayModel(m.model, m.unit_type))
                  .filter(Boolean),
              ),
            ].sort(),
          );
        }
        if (Array.isArray(linesRes?.data)) {
          setLineOptions(
            [
              ...new Set(linesRes.data.map((l) => l.line).filter(Boolean)),
            ].sort(),
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!cachedRegist || keyword || page !== 1 || isRework || modelFilter || unitTypeFilter || sublineFilter) {
          setIsLoading(true);
        }
        const endPoint = `${apiBaseUrl}/registscan${buildUrl()}`;

        const result = await fetchWithAuth(endPoint);

        if (result?.error || !Array.isArray(result?.data)) {
          setError(result?.error || "Gagal memuat data registrasi");
          setDataRegist([]);
          setTotalItems(0);
          setTotalPages(1);
          return;
        }

        setError(null);
        if (page === 1 && !keyword && !isRework && !modelFilter && !unitTypeFilter && !sublineFilter) {
          cachedRegist = result;
        }
        setDataRegist(result.data);
        setTotalItems(Number(result.total) || 0);
        setTotalPages(Number(result.totalPages) || 1);
      } catch (err) {
        console.error(err);
        setError("Gagal memuat data registrasi");
        setDataRegist([]);
        setTotalItems(0);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [keyword, limit, page, isRework, modelFilter, unitTypeFilter, sublineFilter]);

  useEffect(() => {
    if (!alert) return;
    setSuccess(true);
    const timeout = setTimeout(() => {
      setSuccess(false);
      const params = new URLSearchParams(searchParams.toString());
      params.delete("alert");
      const nextUrl = params.toString()
        ? `/manage/scannings?${params.toString()}`
        : "/manage/scannings";
      window.history.replaceState(null, "", nextUrl);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, searchParams]);

  const setRegistSession = (id) => {
    router.push(`/manage/scannings/history/${id}`);
  };

  const handleScanlink = (id) => {
    router.push(`/manage/scannings/scan/${id}`);
  };

  const exportScan = async (row) => {
    if (exportingId !== null) return;
    setExportingId(row.id);
    setExportError(null);
    try {
      const params = new URLSearchParams();
      for (const key of ["model", "unit_type", "po_number", "order_number", "subline"]) {
        params.set(key, row[key] ?? "");
      }
      const endpoint = row.is_rework
        ? `${apiBaseUrl}/rdps/history`
        : `${apiBaseUrl}/rdps/export-scan-history?${params}`;
      const result = await fetchWithAuth(endpoint, {
        cache: "no-store",
        ...(row.is_rework ? { headers: { idRegist: row.id } } : {}),
      });
      if (result?.error || !Array.isArray(result?.data) || result.data.length === 0) {
        throw new Error(result?.error || (lang === "en" ? "No scan data to export" : "Tidak ada data scan untuk diekspor"));
      }
      const fileName = [row.order_number, row.model, row.subline, ...(row.is_rework ? ["rework"] : [])]
        .map(part => String(part ?? "").trim())
        .filter(Boolean)
        .join("_")
        .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_");
      const { default: exportToExcel } = await import("@/components/exportExcel");
      exportToExcel(result.data, `${fileName || "scan-history"}.xlsx`);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : (lang === "en" ? "Failed to export scan data" : "Gagal mengekspor data scan"));
    } finally {
      setExportingId(null);
    }
  };

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    {
      key: "index",
      label: "No",
      sortable: false,
      render: (value) => value,
    },
    {
      key: "timestamps",
      label: lang === "en" ? "Time" : "Waktu",
      sortable: true,
      render: (value) => formatJakartaDateTime(value),
    },
    {
      key: "is_rework",
      label: "Mode",
      sortable: true,
      filterable: true,
      filterOptions: [
        { value: "false", label: "Production" },
        { value: "true", label: "Rework" },
      ],
      render: (value) => {
        const label = value ? "Rework" : "Production";
        return <span className={badgeClass(label)}>{label}</span>;
      },
    },
    {
      key: "model",
      label: "Model",
      sortable: true,
      filterable: true,
      searchable: true,
      filterOptions: modelOptions.length > 0 ? modelOptions : undefined,
      filterValue: (value, row) => displayModel(value, row.unit_type),
      render: (value, row) =>
        value ? (
          <div className="flex items-center gap-2">
            <span>{value}</span>
            {row.unit_type && (
              <span className={badgeClass(row.unit_type)}>{row.unit_type}</span>
            )}
          </div>
        ) : (
          lang === "en" ? "Empty Data" : "Data Kosong"
        ),
    },
    {
      key: "order_number",
      label: "Order Number",
      sortable: true,
    },
    {
      key: "po_number",
      label: "PO Number",
      sortable: true,
    },
    {
      key: "subline",
      label: "Line",
      sortable: true,
      filterable: true,
      searchable: true,
      filterOptions: lineOptions.length > 0 ? lineOptions : undefined,
    },
    {
      key: "plan",
      label: t("common.plan", "Rencana"),
      sortable: false,
    },
    {
      key: "total",
      label: "Scan",
      sortable: false,
    },
    {
      key: "id",
      label: t("common.action", "Aksi"),
      sortable: false,
      align: "right",
      render: (value, row) => (
        <div className="flex gap-2 justify-end">
          {isExportOnly === false && (
            <>
              <BtnDetail url={`/manage/scannings/${row.id}`} />
              <BtnEdit url={`/manage/scannings/edit/${row.id}`} />
              <Button
                size="sm"
                variant="secondary"
                icon={ScanBarcode}
                iconOnly
                onClick={() => handleScanlink(row.id)}
              >
                Scan
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={History}
                iconOnly
                onClick={() => setRegistSession(row.id)}
              >
                {lang === "en" ? "History" : "Riwayat"}
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="secondary"
            icon={Download}
            iconOnly
            isLoading={exportingId === row.id}
            disabled={exportingId !== null}
            onClick={() => exportScan(row)}
          >
            {lang === "en" ? "Export" : "Ekspor"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="Scanning"
      actions={isExportOnly === false ? <BtnCreate url="/manage/scannings/create" /> : null}
    >
      {success && <AlertSuccess text={alert} />}
      {exportError && <Toast key={exportError} text={exportError} type="error" duration={6000} />}
      <DataTable
        columns={columns}
        data={dataRegist}
        searchValue={keyword}
        onSearchChange={(value) => {
          router.push(buildUrl({ keyword: value, page: 1 }));
        }}
        filters={{
          is_rework: isRework,
          model: displayModel(modelFilter, unitTypeFilter),
          subline: sublineFilter,
        }}
        onFilterChange={(key, value) => {
          if (key === "model") {
            const match = value.match(/^(.*)\s+\(([^()]+)\)$/);
            router.push(
              buildUrl({
                model: match ? match[1] : value,
                unit_type: match ? match[2] : "",
                page: 1,
              }),
            );
          } else {
            router.push(buildUrl({ [key]: value, page: 1 }));
          }
        }}
        onClearFilters={() => {
          router.push(
            buildUrl({
              model: "",
              unit_type: "",
              is_rework: "",
              subline: "",
              page: 1,
            }),
          );
        }}
        currentPage={parseInt(page)}
        totalPages={totalPages}
        onPageChange={(newPage) => {
          router.push(buildUrl({ page: newPage }));
        }}
        itemsPerPage={parseInt(limit)}
        onItemsPerPageChange={(newLimit) => {
          router.push(buildUrl({ limit: newLimit, page: 1 }));
        }}
        totalItems={totalItems}
        isLoading={isLoading}
        allowSort={false}
        showPagination={true}
        rowKey="id"
        emptyMessage="Data tidak tersedia"
      />
    </PageContainer>
  );
}
