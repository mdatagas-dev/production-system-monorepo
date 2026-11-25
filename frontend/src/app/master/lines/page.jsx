"use client";
import AlertError from "@/components/alert/error";
import AlertSuccess from "@/components/alert/success";
import FormLine from "@/components/form/formLine";
import DataTable from "@/components/DataTable";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDelete from "@/components/btn/btnDelete";
import Button from "@/components/common/Button";
import Switch from "@/components/common/Switch";
import ErrorState from "@/components/state/errorState";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { sortRows } from "@/lib/datatable.mjs";
import { useEffect, useMemo, useRef, useState } from "react";
import { Trash2, X } from "lucide-react";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

export default function PageLine() {
  const { t, lang } = useLanguage();
  const [resultData, setResultData] = useState([]);
  const [error, setError] = useState(null);
  const [alert, setAlert] = useState(null);
  const [alertError, setAlertError] = useState(null);
  const [createFormKey, setCreateFormKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [sortColumn, setSortColumn] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");
  const [deleteId, setDeleteId] = useState(null);
  const createDialogRef = useRef(null);
  const deleteDialogRef = useRef(null);

  useEffect(() => {
    if (!alert && !alertError) return;
    const timeout = setTimeout(() => {
      setAlert(null);
      setAlertError(null);
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, alertError]);

  // This page loads every line at once (no server pagination), so sorting the
  // full set on the client is correct here.
  const sortedData = useMemo(
    () => sortRows(resultData, sortColumn, sortDirection),
    [resultData, sortColumn, sortDirection],
  );

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    deleteDialogRef.current?.close();
    setDeleteId(null);

    // Optimistic delete: baris langsung hilang dari UI tanpa kedip
    setResultData((prev) => prev.filter((item) => item.id !== targetId));
    const endPoint = `${apiBaseUrl}/line/${targetId}`;
    try {
      const result = await fetchWithAuth(endPoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });
      if (result?.error) {
        setAlertError(result.error);
        await handleData(true);
        return;
      }

      setAlert("Data line berhasil di hapus");
      await handleData(true);
    } catch (err) {
      console.error(err);
      setAlertError("Gagal menghapus line");
      await handleData(true);
    }
  };

  const handleData = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const endPoint = `${apiBaseUrl}/line`;
      const result = await fetchWithAuth(endPoint);

      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat data line");
        setResultData([]);
        return;
      }

      setError(null);
      // Keep stable order by ID so rows never jump on refetch
      const sorted = [...result.data].sort((a, b) => {
        const numA = Number(a.id);
        const numB = Number(b.id);
        if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
        return String(a.id || "").localeCompare(String(b.id || ""));
      });
      setResultData(sorted);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisplay = async (id, display) => {
    // Optimistic update in-place: preserves row index and position
    setResultData((prev) =>
      prev.map((item) => (item.id === id ? { ...item, display } : item)),
    );
    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/line/${id}/display`, {
        method: "PATCH",
        body: JSON.stringify({ display }),
      });
      if (result?.error) {
        setResultData((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, display: !display } : item,
          ),
        );
        return setAlertError(result.error);
      }
      setAlert("Display line berhasil di update");
    } catch (err) {
      console.error(err);
      setResultData((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, display: !display } : item,
        ),
      );
      setAlertError("Gagal mengupdate display line");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());
    const endPoint = `${apiBaseUrl}/line/post`;
    try {
      const result = await fetchWithAuth(endPoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (result?.error) {
        setAlertError(result.error);
        return;
      }

      setError(null);
      e.target.reset();
      createDialogRef.current?.close();
      setAlert("Data line berhasil di tambahkan");
      await handleData(true);
    } catch (err) {
      console.error(err);
      setAlertError("Gagal menambah line");
    }
  };

  useEffect(() => {
    handleData();
  }, []);

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    {
      key: "index",
      label: "No",
      sortable: false,
      render: (_, __, ___, index) => index + 1,
    },
    { key: "line", label: "Line", sortable: true },
    {
      key: "display",
      label: "Display",
      sortable: false,
      render: (value, row) => (
        <Switch
          aria-label={
            lang === "en"
              ? `Show ${row.line} on display`
              : `Tampilkan ${row.line} di display`
          }
          checked={row.display !== false}
          onChange={(checked) => handleDisplay(row.id, checked)}
          size="sm"
        />
      ),
    },
    {
      key: "id",
      label: t("common.action", "Aksi"),
      sortable: false,
      align: "right",
      render: (value, row) => (
        <div className="flex gap-2 justify-end">
          <BtnDelete
            onClick={() => {
              setDeleteId(row.id);
              deleteDialogRef.current?.showModal();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="Line"
      actions={<BtnCreate onClick={() => createDialogRef.current?.showModal()} />}
    >
      {alert && <AlertSuccess text={alert} />}
      {alertError && <AlertError text={alertError} />}

      <div className="w-full flex-1 overflow-auto">
        <DataTable
          columns={columns}
          data={sortedData}
          isLoading={isLoading}
          sortColumn={sortColumn}
          sortDirection={sortDirection}
          onSort={(column, direction) => {
            setSortColumn(column);
            setSortDirection(direction);
          }}
          showSearch={false}
          showPagination={false}
          rowKey="id"
          emptyMessage={
            lang === "en" ? "No line data available" : "Tidak ada data line"
          }
        />
      </div>

      <dialog ref={createDialogRef} onClose={() => { setCreateFormKey(key => key + 1); setAlertError(null); }} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px] overflow-visible">
          <h3 className="text-lg font-bold mb-4">{lang === "en" ? "Add Line" : "Tambah Line"}</h3>
          <FormLine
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
