"use client";
import { accountRole } from "@/lib/userRoles.mjs";
import { Trash2, X } from "lucide-react";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDelete from "@/components/btn/btnDelete";
import BtnEdit from "@/components/btn/btnEdit";
import Button from "@/components/common/Button";
import FormUser from "@/components/form/formUser";
import AlertError from "@/components/alert/error";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import apiBaseUrl from "@/lib/urlEndPoint";
import fetchWithAuth from "@/lib/fetchWithAuth";
import DataTable from "@/components/DataTable";
import AlertSuccess from "@/components/alert/success";
import ErrorState from "@/components/state/errorState";
import { badgeClass } from "@/lib/categories";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

let cachedUser = null;

export default function dashboardUserClient() {
  const { t, lang } = useLanguage();
  const [user, setUser] = useState(cachedUser);
  const [error, setError] = useState(null);
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const limit = Number(searchParams.get("limit")) || 10;
  const keyword = searchParams.get("keyword") || "";
  const alertParam = searchParams.get("alert");
  const [alert, setAlert] = useState(alertParam);
  const [isLoading, setIsLoading] = useState(!cachedUser);
  const [deleteId, setDeleteId] = useState(null);
  const dialogRef = useRef(null);
  const createDialogRef = useRef(null);
  const editDialogRef = useRef(null);
  const [editTarget, setEditTarget] = useState(null);
  const [formError, setFormError] = useState(null);
  const [createFormKey, setCreateFormKey] = useState(0);

  const router = useRouter();

  const handleCreate = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());

    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/users/regist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (result?.error) {
        setFormError(result.error);
        return;
      }

      setFormError(null);
      createDialogRef.current?.close();
      setAlert("user berhasil di tambahkan");
      await fetchData(true);
    } catch (err) {
      console.error(err);
      setFormError(lang === "en" ? "Failed to add user" : "Gagal menambah user");
    }
  };

  const handleOpenEdit = async (row) => {
    setFormError(null);
    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/users/password/${row.id}`, { cache: "no-store" });
      if (result?.error) {
        setFormError(result.error);
        return;
      }
      setEditTarget({ ...row, password: result.password ?? "" });
      editDialogRef.current?.showModal();
    } catch {
      setFormError(lang === "en" ? "Failed to load user password" : "Gagal memuat password user");
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    const form = new FormData(e.target);
    const data = Object.fromEntries(form.entries());

    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/users/update/${editTarget.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (result?.error) {
        setFormError(result.error);
        return;
      }

      setFormError(null);
      editDialogRef.current?.close();
      setEditTarget(null);
      setAlert("User berhasil di update");
      await fetchData(true);
    } catch (err) {
      console.error(err);
      setFormError(lang === "en" ? "Failed to save changes" : "Gagal menyimpan perubahan user");
    }
  };

  useEffect(() => {
    fetchData(!cachedUser ? false : page === 1 && !keyword);
  }, [keyword, limit, page]);

  useEffect(() => {
    if (alertParam) setAlert(alertParam);
  }, [alertParam]);

  useEffect(() => {
    if (!alert) return;
    const timeout = setTimeout(() => {
      setAlert(null);
      if (alertParam) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("alert");
        const nextUrl = params.toString()
          ? `/master/users?${params.toString()}`
          : "/master/users";
        window.history.replaceState(null, "", nextUrl);
      }
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, alertParam, searchParams]);

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    dialogRef.current?.close();
    setDeleteId(null);

    // Optimistic delete: baris langsung hilang dari UI secara instan
    setUser((prev) => {
      const next = {
        ...prev,
        data: Array.isArray(prev?.data)
          ? prev.data.filter((u) => u.id !== targetId)
          : [],
        total: Math.max(0, (Number(prev?.total) || 1) - 1),
      };
      if (page === 1 && !keyword) cachedUser = next;
      return next;
    });

    try {
      const result = await fetchWithAuth(
        `${apiBaseUrl}/users/delete/${targetId}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        },
      );
      if (result?.error) {
        setError(result.error);
        await fetchData(true);
        return;
      }
      cachedUser = null;
      setAlert("User berhasil di hapus");
      await fetchData(true);
    } catch (err) {
      console.error(err);
      setError("Gagal menghapus user");
      await fetchData(true);
    }
  };

  const fetchData = async (silent = false) => {
    try {
      if (!silent) setIsLoading(true);
      const endPoint = `${apiBaseUrl}/users?keyword=${encodeURIComponent(
        keyword,
      )}&page=${page}&limit=${limit}`;

      const result = await fetchWithAuth(endPoint, {
        method: "GET",
        cache: "no-store",
      });

      // Sebelumnya kegagalan diabaikan: data tetap undefined sehingga spinner
      // berputar selamanya walau backend balas 500.
      if (result?.error || !Array.isArray(result?.data)) {
        setError(result?.error || "Gagal memuat data user");
        return;
      }

      const lastPage = Math.max(1, Number(result.totalPages) || 1);
      if (page > lastPage) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", String(lastPage));
        router.replace(`/master/users?${params.toString()}`);
      }
      setError(null);
      if (page === 1 && !keyword) cachedUser = result;
      setUser(result);
    } catch (err) {
      console.error(err);
      setError("Gagal memuat data user");
    } finally {
      setIsLoading(false);
    }
  };

  if (error) {
    return <ErrorState text={error} />;
  }

  const columns = [
    { key: "index", label: "No", width: "80px" },
    { key: "fullname", label: lang === "en" ? "Full name" : "Nama lengkap" },
    { key: "username", label: "Username" },
    {
      key: "roleuser",
      label: t("common.roleUser", "Peran Pengguna"),
      filterable: true,
      render: (value, row) => {
        const role = accountRole(row || { roleuser: value });
        return role ? <span className={badgeClass(role)}>{role === "superuser" ? "Superuser" : "User"}</span> : "-";
      },
    },
    { key: "departement", label: lang === "en" ? "Department" : "Departemen", filterable: true },
    { key: "section", label: lang === "en" ? "Section" : "Bagian", filterable: true },
    {
      key: "id",
      label: t("common.action", "Aksi"),
      align: "right",
      render: (value, row) => (
        <div className="flex gap-2 justify-end">
          <BtnEdit
            onClick={() => handleOpenEdit(row)}
          />
          <BtnDelete
            onClick={() => {
              setDeleteId(value);
              dialogRef.current?.showModal();
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <PageContainer
      title="User"
      actions={<BtnCreate onClick={() => createDialogRef.current?.showModal()} />}
    >
      {alert && <AlertSuccess text={alert} />}
      {formError && <AlertError text={formError} />}
      <DataTable
        columns={columns}
        data={user?.data ?? []}
        isLoading={isLoading}
        allowSort={false}
        rowKey="id"
        emptyMessage="Data Kosong"
        searchValue={keyword}
        onSearchChange={(value) => {
          router.push(
            `?keyword=${encodeURIComponent(value)}&page=1&limit=${limit}`,
          );
        }}
        currentPage={parseInt(page)}
        totalPages={Number(user?.totalPages) || 1}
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
        totalItems={Number(user?.total) || 0}
      />

      <dialog ref={createDialogRef} onClose={() => { setCreateFormKey(key => key + 1); setFormError(null); }} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px] max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <h3 className="text-lg font-bold mb-4">{lang === "en" ? "Add User" : "Tambah User"}</h3>
          <FormUser
            key={createFormKey}
            onSubmit={handleCreate}
            onCancel={() => createDialogRef.current?.close()}
          />
        </div>
        <form method="dialog" className="modal-backdrop">
          <button>{t("common.close", "close")}</button>
        </form>
      </dialog>

      <dialog ref={editDialogRef} onClose={() => { setEditTarget(null); setFormError(null); }} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px] max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <h3 className="text-lg font-bold mb-4">{lang === "en" ? "Edit User" : "Ubah User"}</h3>
          {editTarget && (
            <FormUser
              key={editTarget.id}
              onSubmit={handleEdit}
              onCancel={() => {
                editDialogRef.current?.close();
                setEditTarget(null);
              }}
              initialData={editTarget}
            />
          )}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button
            onClick={() => setEditTarget(null)}
          >
            {t("common.close", "close")}
          </button>
        </form>
      </dialog>

      <dialog ref={dialogRef} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px]">
          <h3 className="font-bold text-lg">{t("common.confirm", "Confirm")}</h3>
          <p className="py-4">{t("common.confirmDeleteMessage", "Apakah kamu yakin akan hapus data ini ?")}</p>
          <div className="modal-action">
            <Button onClick={handleDelete} variant="danger" size="md" icon={Trash2}>
              {t("common.delete", "Delete")}
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={X}
              onClick={() => dialogRef.current?.close()}
            >
              {t("common.close", "Close")}
            </Button>
          </div>
        </div>
      </dialog>
    </PageContainer>
  );
}
