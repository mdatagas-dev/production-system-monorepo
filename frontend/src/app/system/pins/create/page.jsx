"use client";
import { Trash2, X, Clock, CheckCircle2, AlertTriangle } from "lucide-react";
import AlertError from "@/components/alert/error";
import AlertSuccess from "@/components/alert/success";
import FormPin from "@/components/form/formPin";
import DataTable from "@/components/DataTable";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDelete from "@/components/btn/btnDelete";
import Button from "@/components/common/Button";
import ErrorState from "@/components/state/errorState";
import fetchWithAuth from "@/lib/fetchWithAuth";
import { pinStatus } from "@/lib/pinStatus.mjs";
import { formatJakartaDateTime } from "@/lib/dateTime";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

export default function pinCreatePage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [alert, setalert] = useState(null);
  const [alertMsg, setAlertMsg] = useState(null);
  const [dataResult, setDataResult] = useState([]);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [deleteId, setDeleteId] = useState(null);
  const [createFormKey, setCreateFormKey] = useState(0);
  const createDialogRef = useRef(null);
  const deleteDialogRef = useRef(null);

  const handleData = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const result = await fetchWithAuth(`${apiBaseUrl}/pin`);

      // Sebelumnya kegagalan hanya masuk console, sehingga tabel tampil kosong
      // seolah belum ada PIN yang dibuat.
      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat data pin");
        return;
      }

      setError(null);
      setDataResult(result.data);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data pin");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());

    const endPoint = `${apiBaseUrl}/pin/post`;
    try {
      const result = await fetchWithAuth(endPoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (result.error) {
        console.log(result);
        setAlertMsg(result?.error);
        setalert("error");
      } else {
        setAlertMsg(result?.message);
        setalert("success");
        e.target.reset();
        createDialogRef.current?.close();
        await handleData(true);
      }
    } catch (error) {
      console.log(error);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    deleteDialogRef.current?.close();
    setDeleteId(null);

    // Optimistic delete: baris langsung hilang dari UI tanpa kedip
    setDataResult((prev) => prev.filter((item) => item.id !== targetId));
    const endPoint = `${apiBaseUrl}/pin/delete/${targetId}`;
    try {
      const result = await fetchWithAuth(endPoint, {
        method: "DELETE",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
        },
      });
      if (result?.error) {
        setalert("error");
        setAlertMsg(result.error);
        await handleData(true);
        return;
      }

      setalert("success");
      setAlertMsg("Pin berhasil di hapus");
      await handleData(true);
    } catch (err) {
      console.error(err);
      setalert("error");
      setAlertMsg("Gagal menghapus pin");
      await handleData(true);
    }
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    handleData();
  }, []);

  useEffect(() => {
    if (!alert) return;
    const time = setTimeout(() => {
      setalert(null);
      setAlertMsg(null);
    }, 3000);
    return () => clearTimeout(time);
  }, [alert]);

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    {
      key: "date",
      label: t("common.date", "Tanggal"),
      render: (value) => formatJakartaDateTime(value),
    },
    { key: "pin", label: "Pin" },
    {
      key: "status",
      label: "Status",
      render: (_, row) => {
        const status = pinStatus(row.date, now);
        const states = {
          active: { label: lang === "en" ? "Valid" : "Berlaku", icon: CheckCircle2, style: "bg-success/10 text-ink" },
          expired: { label: lang === "en" ? "Expired" : "Kedaluwarsa", icon: AlertTriangle, style: "bg-danger/10 text-danger-ink" },
          scheduled: { label: lang === "en" ? "Not yet valid" : "Belum berlaku", icon: Clock, style: "bg-subtle text-ink-soft" },
          unknown: { label: lang === "en" ? "Invalid date" : "Tanggal tidak valid", icon: AlertTriangle, style: "bg-danger/10 text-danger-ink" },
        };
        const state = states[status];
        const Icon = state.icon;
        return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${state.style}`}><Icon className="h-4 w-4" aria-hidden="true" />{state.label}</span>;
      },
    },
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
      title="Auth Production"
      actions={<BtnCreate onClick={() => createDialogRef.current?.showModal()} />}
    >
      {alert === "error" ? (
        <AlertError text={alertMsg} />
      ) : alert === "success" ? (
        <AlertSuccess text={alertMsg} />
      ) : null}
      <DataTable
        columns={columns}
        data={dataResult}
        isLoading={isLoading}
        allowSort={false}
        showSearch={false}
        showPagination={false}
        rowKey="id"
        emptyMessage={lang === "en" ? "No PIN data available" : "Tidak ada data pin"}
      />

      <dialog ref={createDialogRef} onClose={() => { setCreateFormKey(key => key + 1); if (alert === "error") { setalert(null); setAlertMsg(null); } }} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px] overflow-visible">
          <h3 className="text-lg font-bold mb-4">{lang === "en" ? "Add PIN" : "Tambah PIN"}</h3>
          <FormPin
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
