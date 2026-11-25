"use client";
import AlertSuccess from "@/components/alert/success";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDelete from "@/components/btn/btnDelete";
import BtnDetail from "@/components/btn/btnDetail";
import BtnEdit from "@/components/btn/btnEdit";
import DataTable from "@/components/DataTable";
import ModalConfirm from "@/components/modal/modal";
import ErrorState from "@/components/state/errorState";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { formatJakartaDateTime } from "@/lib/dateTime";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

let cachedBomlist = null;

export default function BomlistClient() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [dataResult, setDataResult] = useState(cachedBomlist?.data || []);
  const [totalItems, setTotalItems] = useState(cachedBomlist?.total || 0);
  const [totalPages, setTotalPages] = useState(cachedBomlist?.totalPages || 1);
  const [error, setError] = useState(null);
  const searchParams = useSearchParams();
  const alertParam = searchParams.get("alert");
  const [alert, setAlert] = useState(alertParam);
  const [selectedEndpoint, setSelectedEndpoint] = useState("");
  const page = Number(searchParams.get("page")) || 1;
  const limit = Number(searchParams.get("limit")) || 10;
  const keyword = searchParams.get("keyword") || "";
  const [isLoading, setIsLoading] = useState(!cachedBomlist);
  const requestId = useRef(0);

  useEffect(() => {
    if (alertParam) setAlert(alertParam);
  }, [alertParam]);

  const fetchData = async (limit, page, keyword) => {
    const currentRequest = ++requestId.current;
    try {
      if (!cachedBomlist || keyword || page !== 1) setIsLoading(true);
      const endPoint = `${apiBaseUrl}/bomlist?keyword=${encodeURIComponent(
        keyword,
      )}&page=${page}&limit=${limit}`;

      const result = await fetchWithAuth(endPoint);
      if (currentRequest !== requestId.current) return;

      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat data bomlist");
        setDataResult([]);
        setTotalItems(0);
        setTotalPages(1);
        return;
      }

      setError(null);
      if (page === 1 && !keyword) cachedBomlist = result;
      setDataResult(result.data);
      setTotalItems(Number(result.total) || 0);
      setTotalPages(Number(result.totalPages) || 1);
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      console.error("catch error:", err);
      setError("Gagal memuat data bomlist");
      setDataResult([]);
      setTotalItems(0);
      setTotalPages(1);
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  };

  const handleDeleted = async (endpoint) => {
    const deletedId = endpoint.split("/").pop();
    requestId.current += 1;
    cachedBomlist = null;
    const remaining = Math.max(0, totalItems - 1);
    const lastPage = Math.max(1, Math.ceil(remaining / limit));
    setDataResult((rows) => rows.filter((row) => row.id !== deletedId));
    setTotalItems(remaining);
    setTotalPages(lastPage);
    setAlert("data berhasil di hapus");
    setSelectedEndpoint("");
    if (page > lastPage) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("page", String(lastPage));
      router.replace(`/master/bomlists?${params.toString()}`);
    } else {
      await fetchData(limit, page, keyword);
    }
  };

  useEffect(() => {
    fetchData(limit, page, keyword);
  }, [limit, page, keyword]);

  useEffect(() => {
    if (!alert) return;
    const timeout = setTimeout(() => {
      setAlert(null);
      if (alertParam) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("alert");
        const nextUrl = params.toString()
          ? `/master/bomlists?${params.toString()}`
          : "/master/bomlists";
        window.history.replaceState(null, "", nextUrl);
      }
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, alertParam, searchParams]);

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    {
      key: "timestamps",
      label: lang === "en" ? "Time" : "Waktu",
      sortable: true,
      render: (value) => formatJakartaDateTime(value),
    },
    { key: "model", label: "Model", sortable: true, filterable: true, searchable: true },
    { key: "order_number", label: "Batch", sortable: true },
    { key: "po_number", label: "PO Number", sortable: true },
    { key: "sn", label: "SN Unit", sortable: true },
    { key: "sn_motor", label: "SN AC Motor", sortable: false },
    { key: "pcb_odu", label: "PCB ODU", sortable: false },
    { key: "pcb_wm", label: "PCB WM", sortable: false },
    { key: "frame_pcb", label: "FRAME PCB", sortable: false },
    {
      key: "sn_accessories",
      label: lang === "en" ? "SN Accessories" : "SN Aksesoris",
      sortable: false,
    },
    { key: "pcb_idu", label: "SN Electrical", sortable: false },
    {
      key: "sn_carton",
      label: lang === "en" ? "SN Carton" : "SN Karton",
      sortable: false,
    },
    {
      key: "id",
      label: t("common.action", "Aksi"),
      sortable: false,
      align: "right",
      render: (value, row) => (
        <div className="flex gap-2 justify-end">
          <BtnDetail url={`/master/bomlists/${row.id}`} />
          <BtnEdit url={`/master/bomlists/edit/${row.id}`} />
          <BtnDelete
            onClick={() => {
              setSelectedEndpoint(`${apiBaseUrl}/bomlist/delete/${row.id}`);
              document.getElementById("my_modal_5")?.showModal();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="Bomlist"
      actions={<BtnCreate url={`/master/bomlists/create`} />}
    >
      {alert && <AlertSuccess text={alert} />}
      <DataTable
        columns={columns}
        data={dataResult}
        searchValue={keyword}
        onSearchChange={(value) => {
          router.push(
            `?keyword=${encodeURIComponent(value)}&page=1&limit=${limit}`,
          );
        }}
        currentPage={parseInt(page)}
        totalPages={totalPages}
        onPageChange={(newPage) => {
          router.push(
            `?keyword=${encodeURIComponent(
              keyword,
            )}&page=${newPage}&limit=${limit}`,
          );
        }}
        itemsPerPage={parseInt(limit)}
        onItemsPerPageChange={(newLimit) => {
          router.push(
            `?keyword=${encodeURIComponent(keyword)}&page=1&limit=${newLimit}`,
          );
        }}
        totalItems={totalItems}
        isLoading={isLoading}
        allowSort={false}
        showPagination={true}
        rowKey="id"
      />

      <ModalConfirm
        endpoint={selectedEndpoint}
        onDeleted={handleDeleted}
        urlBack={`/master/bomlists`}
      />
    </PageContainer>
  );
}
