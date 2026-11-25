"use client";
import AlertError from "@/components/alert/error";
import AlertSuccess from "@/components/alert/success";
import BtnCreate from "@/components/btn/btnCreate";
import BtnDelete from "@/components/btn/btnDelete";
import BtnDetail from "@/components/btn/btnDetail";
import BtnEdit from "@/components/btn/btnEdit";
import Button from "@/components/common/Button";
import DataTable from "@/components/DataTable";
import ErrorState from "@/components/state/errorState";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useRouter, useSearchParams } from "next/navigation";
import { Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { badgeClass } from "@/lib/categories";
import resolveImageUrl from "@/lib/resolveImageUrl";
import { PageContainer } from "@/components/layout/PageContainer";
import { useLanguage } from "@/hooks/useLanguage";

let cachedModel = null;

// Metadata yang tidak ditampilkan di modal detail: nomor baris tabel, id,
// semua timestamp (timestamps, created_at, updated_at, deleted_at, ...), dan
// linkimage — fotonya sudah tampil sebagai pratinjau di atas.
const isDetailMeta = (key) =>
  key === "index" ||
  key === "id" ||
  key === "linkimage" ||
  key === "timestamps" ||
  /_at$/.test(key);

// Label & urutan field modal detail. Field yang tidak dikenal tetap tampil
// dengan label yang diambil dari key-nya (unit_type -> "Unit type").
const DETAIL_ORDER = [
  "brand",
  "model",
  "product",
  "unit_type",
  "pk",
  "use_scale",
  "weight_min_kg",
  "weight_max_kg",
];
const DETAIL_LABELS = {
  brand: "Brand",
  model: "Model",
  product: "Product",
  unit_type: "Unit Type",
  pk: "PK",
  use_scale: "Use Scale",
  weight_min_kg: "Minimum Weight (kg)",
  weight_max_kg: "Maximum Weight (kg)",
};
const DETAIL_BADGES = new Set(["product", "unit_type"]);

export default function ModelClient() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const keyword = searchParams.get("keyword") || "";
  const limit = Number(searchParams.get("limit")) || 10;
  const alertParam = searchParams.get("alert");
  const [alert, setAlert] = useState(alertParam);
  const [dataResult, setDataResult] = useState(cachedModel?.data || []);
  const [totalItems, setTotalItems] = useState(cachedModel?.total || 0);
  const [totalPages, setTotalPages] = useState(cachedModel?.totalPages || 1);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(!cachedModel);
  const [deleteId, setDeleteId] = useState(null);
  const [detailRow, setDetailRow] = useState(null);
  const dialogRef = useRef(null);
  const detailDialogRef = useRef(null);

  useEffect(() => {
    if (alertParam) setAlert(alertParam);
  }, [alertParam]);

  const fetchData = async (silent = false) => {
    try {
      if (!silent && (!cachedModel || keyword || page !== 1)) {
        setIsLoading(true);
      }
      const endPoint = `${apiBaseUrl}/model?keyword=${encodeURIComponent(
        keyword,
      )}&page=${page}&limit=${limit}`;

      const response = await fetchWithAuth(endPoint);

      if (response?.error || !Array.isArray(response?.data)) {
        setError(response?.error || "Gagal memuat data model");
        setDataResult([]);
        setTotalItems(0);
        setTotalPages(1);
        return;
      }

      const lastPage = Math.max(1, Number(response.totalPages) || 1);
      if (page > lastPage) {
        const params = new URLSearchParams(searchParams.toString());
        params.set("page", String(lastPage));
        router.replace(`/master/models?${params.toString()}`);
      }
      setError(null);
      if (page === 1 && !keyword) cachedModel = response;
      setDataResult(response.data);
      setTotalItems(Number(response.total) || 0);
      setTotalPages(Number(response.totalPages) || 1);
    } catch (err) {
      setError(err.message);
      setDataResult([]);
      setTotalItems(0);
      setTotalPages(1);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, keyword]);

  useEffect(() => {
    if (!alert) return;
    const timeout = setTimeout(() => {
      setAlert(null);
      if (alertParam) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("alert");
        const nextUrl = params.toString()
          ? `/master/models?${params.toString()}`
          : "/master/models";
        window.history.replaceState(null, "", nextUrl);
      }
    }, 3000);
    return () => clearTimeout(timeout);
  }, [alert, alertParam, searchParams]);

  if (error) {
    return <ErrorState text={error} />;
  }

  const handleDelete = async () => {
    if (!deleteId) return;
    const targetId = deleteId;
    dialogRef.current?.close();
    setDeleteId(null);

    // Optimistic delete: baris langsung hilang dari UI tanpa kedip
    setDataResult((prev) => {
      const next = Array.isArray(prev)
        ? prev.filter((item) => item.id !== targetId)
        : [];
      if (page === 1 && !keyword && cachedModel) {
        cachedModel = {
          ...cachedModel,
          data: next,
          total: Math.max(0, (Number(cachedModel.total) || 1) - 1),
        };
      }
      return next;
    });
    setTotalItems((prev) => Math.max(0, prev - 1));

    try {
      const result = await fetchWithAuth(
        `${apiBaseUrl}/model/delete/${targetId}`,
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

      cachedModel = null;
      setAlert("Model berhasil di hapus");
      await fetchData(true);
    } catch (err) {
      console.error(err);
      setError("Gagal menghapus data model");
      await fetchData(true);
    }
  };

  // Semua field data ikut tampil di modal, kecuali metadata (lihat
  // isDetailMeta): id, timestamps, created/updated/deleted_at, nomor baris.
  const detailFields = detailRow
    ? (() => {
        const entries = Object.entries(detailRow).filter(
          ([key]) => !isDetailMeta(key),
        );
        const byKey = new Map(entries);
        const ordered = [
          ...DETAIL_ORDER.filter((key) => byKey.has(key)),
          ...entries
            .map(([key]) => key)
            .filter((key) => !DETAIL_ORDER.includes(key)),
        ];
        return ordered.map((key) => ({
          key,
          label:
            DETAIL_LABELS[key] ??
            key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()),
          value: byKey.get(key),
          badge: DETAIL_BADGES.has(key),
        }));
      })()
    : [];

  // Null/kosong -> "-", boolean -> Ya/Tidak, objek -> JSON, sisanya string.
  const renderDetailValue = (item) => {
    const { value } = item;
    if (value === null || value === undefined || value === "") return "-";
    if (typeof value === "boolean")
      return value
        ? lang === "en"
          ? "Yes"
          : "Ya"
        : lang === "en"
          ? "No"
          : "Tidak";
    if (typeof value === "object") return JSON.stringify(value);
    if (item.badge)
      return <span className={badgeClass(String(value))}>{String(value)}</span>;
    return String(value);
  };

  const columns = [
    {
      key: "index",
      label: "No",
      sortable: false,
      render: (value) => value,
    },
    {
      key: "linkimage",
      label: lang === "en" ? "Image" : "Gambar",
      sortable: false,
      render: (value, row) =>
        value === null || value === "" ? (
          <span className="text-ink-muted">{lang === "en" ? "No Image" : "Tidak ada gambar"}</span>
        ) : (
          <img
            src={resolveImageUrl(value)}
            alt={row.model}
            className="w-16 h-12 object-cover rounded"
          />
        ),
    },
    { key: "brand", label: "Brand", sortable: true, filterable: true },
    { key: "model", label: "Model", sortable: true },
    {
      key: "product",
      label: "Product",
      sortable: true,
      filterable: true,
      render: (value) =>
        value ? <span className={badgeClass(value)}>{value}</span> : "-",
    },
    {
      key: "unit_type",
      label: "Unit Type",
      sortable: true,
      filterable: true,
      render: (value) =>
        value ? <span className={badgeClass(value)}>{value}</span> : "-",
    },
    { key: "pk", label: "PK", sortable: false },
    {
      key: "id",
      label: t("common.action", "Aksi"),
      sortable: false,
      align: "right",
      render: (value, row) => (
        <div className="flex gap-2 justify-end">
          <BtnDetail
            onClick={() => {
              setDetailRow(row);
              detailDialogRef.current?.showModal();
            }}
          />
          <BtnEdit url={`/master/models/edit/${row.id}`} />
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
      title="Model"
      actions={<BtnCreate url="/master/models/create" />}
    >
      {alert ? <AlertSuccess text={alert} /> : <AlertError text={error} />}

      <DataTable
        columns={columns}
        data={dataResult}
        searchValue={keyword}
        onSearchChange={(value) => {
          router.push(
            `/master/models?keyword=${encodeURIComponent(value)}&page=1&limit=${limit}`,
          );
        }}
        currentPage={parseInt(page)}
        totalPages={totalPages}
        onPageChange={(newPage) => {
          router.push(
            `/master/models?page=${newPage}&limit=${limit}&keyword=${encodeURIComponent(keyword)}`,
          );
        }}
        itemsPerPage={parseInt(limit)}
        onItemsPerPageChange={(newLimit) => {
          router.push(
            `/master/models?page=1&limit=${newLimit}&keyword=${encodeURIComponent(keyword)}`,
          );
        }}
        totalItems={totalItems}
        isLoading={isLoading}
        allowSort={false}
        showPagination={true}
        rowKey="id"
        emptyMessage={
          lang === "en" ? "No data available" : "Tidak ada data"
        }
      />

      <dialog ref={dialogRef} className="modal modal-bottom sm:modal-middle">
        <div className="modal-box rounded-[28px]">
          <h3 className="font-bold text-lg">
            {t("common.confirm", "Confirm")}
          </h3>
          <p className="py-4">
            {t(
              "common.confirmDeleteMessage",
              "Apakah kamu yakin akan hapus data ini ?",
            )}
          </p>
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

      <dialog
        ref={detailDialogRef}
        className="modal modal-bottom sm:modal-middle"
      >
        <div className="modal-box rounded-[28px] max-w-3xl">
          <h3 className="font-bold text-lg mb-4">Detail Model</h3>
          {detailRow && (
            <div className="flex w-full flex-col gap-4 md:flex-row">
              <div className="w-full md:w-[280px]">
                {detailRow.linkimage ? (
                  <img
                    src={resolveImageUrl(detailRow.linkimage)}
                    alt={detailRow.model}
                    className="w-full h-56 object-cover rounded-sm"
                  />
                ) : (
                  <div className="w-full h-56 flex justify-center items-center bg-gray-200 rounded-sm">
                    <span className="text-gray-500">
                      {lang === "en" ? "No Image" : "Tidak ada gambar"}
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full grid grid-cols-2 gap-4">
                {detailFields.map((item) => (
                  <div key={item.key}>
                    <p className="text-[0.875rem] font-semibold text-ink-soft">
                      {item.label}
                    </p>
                    <p className="text-[16px]">{renderDetailValue(item)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="modal-action">
            <Button
              variant="secondary"
              size="md"
              icon={X}
              onClick={() => detailDialogRef.current?.close()}
            >
              {t("common.close", "Close")}
            </Button>
          </div>
        </div>
      </dialog>
    </PageContainer>
  );
}
