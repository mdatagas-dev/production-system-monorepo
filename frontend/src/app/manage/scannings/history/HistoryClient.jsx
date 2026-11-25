"use client";
import BtnBack from "@/components/btn/btnBack";
import BtnEdit from "@/components/btn/btnEdit";
import DataTable from "@/components/DataTable";
import Button from "@/components/common/Button";
import BtnDelete from "@/components/btn/btnDelete";
import { Download } from "lucide-react";
import fetchWithAuth from "@/lib/fetchWithAuth";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import importExcel from "@/components/exportExcel";
import apiBaseUrl from "@/lib/urlEndPoint";
import ModalConfirm from "@/components/modal/modal";
import ModalPin from "@/components/modal/pin";
import AlertSuccess from "@/components/alert/success";
import AlertError from "@/components/alert/error";
import ErrorState from "@/components/state/errorState";
import FormRecordScanPage from "@/components/form/formRecord";
import { badgeClass } from "@/lib/categories";
import { formatJakartaDateTime } from "@/lib/dateTime";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

export default function HistoryScanClient() {
  const { lang, t } = useLanguage();
  // Id registrasi datang dari URL (/manage/scannings/history/{registId}),
  // sama seperti halaman detail & edit.
  const { registId } = useParams();
  //declaration
  const [selectedEndpoint, setSelectedEndpoint] = useState("");
  const searchParams = useSearchParams();
  const router = useRouter();
  const page = Number(searchParams.get("page")) || 1;
  const alertParam = searchParams.get("alert");
  const [alert, setAlert] = useState(alertParam || "");
  const limit = Number(searchParams.get("limit")) || 10;
  const keyword = searchParams.get("keyword") || "";
  const [dataResult, setDataResult] = useState({});
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const requestId = useRef(0);
  const editDialogRef = useRef(null);
  const pinRef = useRef(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editError, setEditError] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  //fetching
  const fetchData = async (silent = false) => {
    const currentRequest = ++requestId.current;
    const endPoint = `${apiBaseUrl}/rdps/history?keyword=${encodeURIComponent(
      keyword,
    )}&page=${page}&limit=${limit}`;
    try {
      if (!silent) setIsLoading(true);
      // Halaman ini terikat pada satu registrasi. Tanpa id, header terkirim
      // sebagai "null" dan backend membalas 500.
      if (!registId) {
        setError("Pilih registrasi dulu dari halaman Scanning");
        return;
      }

      const fetch = await fetchWithAuth(endPoint, {
        cache: "no-store",
        headers: {
          idRegist: registId,
        },
      });
      if (currentRequest !== requestId.current) return;
      // Sebelumnya kegagalan hanya masuk console, sehingga spinner berputar
      // selamanya karena dataResult tetap array kosong.
      if (fetch?.error || !Array.isArray(fetch?.data)) {
        setError(fetch?.error || "Gagal memuat history scan");
        return;
      }

      setError(null);
      setDataResult(fetch);
      const lastPage = Math.max(1, Number(fetch.totalPages) || 1);
      if (page > lastPage) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", String(lastPage));
        router.replace(`/manage/scannings/history/${registId}?${params.toString()}`);
      }
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      console.error(err);
      setError("Gagal memuat history scan");
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    setDataResult({});
    fetchData();
    return () => { requestId.current += 1; };
  }, [page, limit, keyword, registId]);

  const handleDeleted = async (endpoint) => {
    const deletedId = endpoint.split("/").pop();
    requestId.current += 1;
    setDataResult((previous) => ({
      ...previous,
      data: (previous.data || []).filter((row) => row.id !== deletedId),
      total: Math.max(0, (Number(previous.total) || 0) - 1),
    }));
    setSelectedEndpoint("");
    setAlert(lang === "en" ? "Data successfully deleted" : "data berhasil di hapus");
    await fetchData(true);
  };

  useEffect(() => {
    if (alertParam) setAlert(alertParam);
  }, [alertParam]);

  useEffect(() => {
    if (!alert) return;
    const timeout = setTimeout(() => {
      setAlert("");
      if (searchParams.get("alert")) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("alert");
        const nextUrl = params.toString()
          ? `/manage/scannings/history/${registId}?${params.toString()}`
          : `/manage/scannings/history/${registId}`;
        window.history.replaceState(null, "", nextUrl);
      }
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, searchParams, registId]);

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());
    const isPinValidate = await pinRef.current?.openModal();

    if (isPinValidate !== true) {
      if (isPinValidate?.error) {
        setEditError(isPinValidate.error);
      }
      return;
    }

    try {
      setIsEditing(true);
      const endPoint = `${apiBaseUrl}/rdps/edit/${editTarget.id}`;
      const result = await fetchWithAuth(endPoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (result?.error) {
        setEditError(result.error);
        return;
      }

      setEditError(null);
      editDialogRef.current?.close();
      setEditTarget(null);
      setAlert(
        lang === "en" ? "Data successfully updated" : "data berhasil di ubah",
      );
      await fetchData(true);
    } catch (err) {
      console.error(err);
      setEditError(
        lang === "en" ? "Failed to save changes" : "Gagal mengubah data",
      );
    } finally {
      setIsEditing(false);
    }
  };

  const exportExcel = async () => {
    const endPoint = `${apiBaseUrl}/rdps/history?keyword=${encodeURIComponent(
      keyword,
    )}`;
    try {
      const fetch = await fetchWithAuth(endPoint, {
        cache: "no-store",
        headers: {
          idRegist: registId,
        },
      });

      importExcel(fetch.data, "history.xlsx");
    } catch (error) {
      console.log("terjadi kesalahan export", error);
    }
  };

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    {
      key: "timestamps",
      label: "TIME",
      render: (value) => formatJakartaDateTime(value),
    },
    { key: "sn", label: "SN" },
    { key: "sn_motor", label: "MOTOR" },
    { key: "pcb_idu", label: "PCB IDU" },
    { key: "pcb_odu", label: "PCB ODU / PORTABLE" },
    { key: "pcb_wm", label: "PCB WM" },
    { key: "frame_pcb", label: "FRAME PCB" },
    {
      key: "sn_accessories",
      label: lang === "en" ? "ACCESSORIES" : "AKSESORIS",
    },
    {
      key: "sn_carton",
      label: lang === "en" ? "CARTON" : "KARTON",
    },
    {
      key: "id",
      label: lang === "en" ? "ACTION" : "AKSI",
      align: "right",
      render: (value, row) => (
        <div className="flex gap-2 justify-end">
          <BtnEdit
            onClick={() => {
              setEditTarget(row);
              setEditError(null);
              editDialogRef.current?.showModal();
            }}
          />
          <BtnDelete
            onClick={() => {
              setSelectedEndpoint(`${apiBaseUrl}/rdps/delete/${value}`);
              document.getElementById("my_modal_5").showModal();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="Riwayat Scanning"
      actions={
        <div className="flex gap-2">
          <Button onClick={exportExcel} variant="secondary" icon={Download}>
            {lang === "en" ? "Export" : "Ekspor"}
          </Button>
          <BtnBack url="/manage/scannings" />
        </div>
      }
    >
      {alert && <AlertSuccess text={alert} />}
      <p className="flex items-center gap-2">
        <span>Mode:</span>
        <span
          className={badgeClass(
            dataResult.validation?.is_rework ? "Rework" : "Production",
          )}
        >
          {dataResult.validation?.is_rework ? "Rework" : "Production"}
        </span>
      </p>

      <DataTable
        columns={columns}
        data={dataResult?.data ?? []}
        isLoading={isLoading}
        allowSort={false}
        rowKey="id"
        emptyMessage={
          lang === "en" ? "No data available" : "Tidak ada data"
        }
        searchValue={keyword}
        onSearchChange={(value) => {
          router.push(
            `?keyword=${encodeURIComponent(value)}&page=1&limit=${limit}`,
          );
        }}
        currentPage={parseInt(page)}
        totalPages={Number(dataResult?.totalPages) || 1}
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
        totalItems={Number(dataResult?.total) || 0}
      />

      {/* Open the modal using document.getElementById('ID').showModal() method */}
      <ModalConfirm
        urlBack={`/manage/scannings/history/${registId}`}
        endpoint={selectedEndpoint}
        onDeleted={handleDeleted}
      />

      <dialog
        ref={editDialogRef}
        onClose={() => {
          setEditTarget(null);
          setEditError(null);
        }}
        className="modal modal-bottom sm:modal-middle"
      >
        <div className="modal-box rounded-[28px] overflow-visible">
          <h3 className="text-lg font-bold mb-4">
            {lang === "en" ? "Edit Scan History" : "Edit Riwayat Scanning"}
          </h3>
          {editError && <AlertError text={editError} />}
          {editTarget && (
            <FormRecordScanPage
              key={editTarget.id}
              initialData={editTarget}
              validation={dataResult?.validation}
              onSubmit={handleEdit}
              loading={isEditing}
              onCancel={() => {
                editDialogRef.current?.close();
                setEditTarget(null);
              }}
            />
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setEditTarget(null)}>
            {t("common.close", "close")}
          </button>
        </form>
      </dialog>

      <ModalPin ref={pinRef} id="edit_pin_modal" />
    </PageContainer>
  );
}
