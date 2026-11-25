"use client";
import AlertError from "@/components/alert/error";
import AlertSuccess from "@/components/alert/success";
import FormUPH from "@/components/form/formUph";
import ErrorState from "@/components/state/errorState";
import DataTable from "@/components/DataTable";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDelete from "@/components/btn/btnDelete";
import Button from "@/components/common/Button";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { badgeClass } from "@/lib/categories";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

export default function PageUph() {
  const { t, lang } = useLanguage();
  const [DataResult, setDataResult] = useState([]);
  const [error, setError] = useState(null);
  const [alert, setAlert] = useState(null);
  const [alertError, setAlertError] = useState(null);
  const [createFormKey, setCreateFormKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteId, setDeleteId] = useState(null);
  const createDialogRef = useRef(null);
  const deleteDialogRef = useRef(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const keyword = searchParams.get("keyword") || "";
  const page = Number(searchParams.get("page")) || 1;
  const limit = Number(searchParams.get("limit")) || 10;

  useEffect(() => {
    if (!alert && !alertError) return;
    const timeout = setTimeout(() => {
      setAlert(null);
      setAlertError(null);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, alertError]);

  const handleData = async (keyword, page, limit, silent = false) => {
    const endPoint = `${apiBaseUrl}/uph?keyword=${encodeURIComponent(
      keyword,
    )}&page=${page}&limit=${limit}`;
    try {
      if (!silent) setIsLoading(true);
      const result = await fetchWithAuth(endPoint);

      // `error` di sini sebelumnya tidak terdefinisi (ReferenceError di dalam
      // catch), jadi kegagalan tidak pernah tampil di layar.
      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat data UPH");
        return;
      }

      const lastPage = Math.max(1, Number(result.totalPages) || 1);
      if (page > lastPage) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", String(lastPage));
        router.replace(`/master/uph?${params.toString()}`);
      }
      setError(null);
      setDataResult(result);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data UPH");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());

    const endPoint = `${apiBaseUrl}/uph/post`;
    try {
      const result = await fetchWithAuth(endPoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (result?.error) {
        setAlertError(result.error);
        return;
      }

      setError(null);
      setAlert("Data UPH berhasil di tambahkan");
      e.target.reset();
      createDialogRef.current?.close();
      await handleData(keyword, page, limit, true);
    } catch (err) {
      console.error(err);
      setAlertError("Gagal menyimpan data UPH");
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    deleteDialogRef.current?.close();
    setDeleteId(null);

    // Optimistic delete: baris langsung hilang dari UI tanpa kedip
    setDataResult((prev) => ({
      ...prev,
      data: Array.isArray(prev?.data)
        ? prev.data.filter((item) => item.id !== targetId)
        : [],
    }));
    const endPoint = `${apiBaseUrl}/uph/delete/${targetId}`;
    try {
      const result = await fetchWithAuth(endPoint, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (result?.error) {
        setAlertError(result.error);
        await handleData(keyword, page, limit, true);
        return;
      }

      setError(null);
      setAlert("Data UPH berhasil di hapus");
      await handleData(keyword, page, limit, true);
    } catch (err) {
      console.error(err);
      setAlertError("Gagal menghapus data UPH");
      await handleData(keyword, page, limit, true);
    }
  };

  useEffect(() => {
    handleData(keyword, page, limit);
  }, [keyword, page, limit]);

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    { key: "index", label: "No", width: "80px" },
    {
      key: "model",
      label: "Model",
      filterable: true,
      searchable: true,
      filterValue: (value) =>
        `${[value?.name, value?.unitType].filter(Boolean).join(" (")}${
          value?.unitType ? ")" : ""
        }`,
      render: (value) =>
        value?.name ? (
          <div className="flex items-center gap-2">
            <span>{value.name}</span>
            {value.unitType && (
              <span className={badgeClass(value.unitType)}>
                {value.unitType}
              </span>
            )}
          </div>
        ) : (
          "-"
        ),
    },
    {
      key: "line",
      label: "Line",
      filterable: true,
      searchable: true,
      filterValue: (value) => value?.name,
      render: (value) => value?.name ?? "-",
    },
    { key: "uph", label: "Uph", render: (value) => value ?? 0 },
    {
      key: "id",
      label: t("common.action", "Aksi"),
      align: "right",
      render: (value) => (
        <div className="flex gap-2 justify-end">
          <BtnDelete
            onClick={() => {
              setDeleteId(value);
              deleteDialogRef.current?.showModal();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="UPH"
      actions={<BtnCreate onClick={() => createDialogRef.current?.showModal()} />}
    >
      {alert && <AlertSuccess text={alert} />}
      {alertError && <AlertError text={alertError} />}

      <DataTable
        columns={columns}
        data={DataResult?.data ?? []}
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
        totalPages={Number(DataResult?.totalPages) || 1}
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
        totalItems={Number(DataResult?.total) || 0}
      />

      <dialog ref={createDialogRef} onClose={() => { setCreateFormKey(key => key + 1); setAlertError(null); }} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px] overflow-visible">
          <h3 className="text-lg font-bold mb-4">{lang === "en" ? "Add UPH" : "Tambah UPH"}</h3>
          <FormUPH
            key={createFormKey}
            onSubmit={handleSubmit}
            onCancel={() => createDialogRef.current?.close()}
          />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>{t("common.close", "close")}</button>
        </form>
      </dialog>

      <dialog ref={deleteDialogRef} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px]">
          <h3 className="font-bold text-lg">{t("common.confirm", "Confirm")}</h3>
          <p className="py-4 text-ink-muted">
            {t("common.confirmDeleteMessage", "Apakah kamu yakin akan hapus data ini ?")}
          </p>
          <div className="modal-action flex justify-end gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={X}
              onClick={() => {
                deleteDialogRef.current?.close();
                setDeleteId(null);
              }}
            >
              {t("common.close", "Close")}
            </Button>
            <Button onClick={handleDelete} variant="danger" size="md" icon={Trash2}>
              {t("common.delete", "Delete")}
            </Button>
          </div>
        </div>
        <form method="dialog" className="modal-backdrop">
          <button onClick={() => setDeleteId(null)}>close</button>
        </form>
      </dialog>
    </PageContainer>
  );
}
