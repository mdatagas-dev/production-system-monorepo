"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/PageContainer";
import DataTable from "@/components/DataTable";
import BtnCreate from "@/components/btn/btnCreate";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { todayISO } from "@/lib/calendar.mjs";
import AlertError from "@/components/alert/error";
import AlertSuccess from "@/components/alert/success";
import { Check, Eye, Plus, X } from "lucide-react";
import { formatJakartaDateTime } from "@/lib/dateTime";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { badgeClass, displayModel } from "@/lib/categories";

const fields = [
  ["created_at", "Timestamp", false, "timestamp"],
  ["model", "Model", true], ["batch", "Batch", true], ["po_number", "PO Number"],
  ["barcode", "SN", true], ["boardcode", "Board Code"], ["itemcode", "Item Code", true],
  ["defectcode", "Defect Code", true], ["defectreason", "Defect Reason", true],
];

export default function RepairPage() {
  const router = useRouter();
  const dialogRef = useRef(null);
  const [createModel, setCreateModel] = useState(null);
  const [modelOptions, setModelOptions] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  // Value = id baris master model (model+unit_type), bukan nama model —
  // supaya tipe unit ikut terpilih begitu model dipilih, sama seperti
  // formRegisScan/formBomlist. Nama model dikirim lewat input terpisah
  // karena endpoint /repair hanya menyimpan nama model.
  const [selectedModelId, setSelectedModelId] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [message, setMessage] = useState("");

  const selectedModelRow = modelOptions.find((item) => item.id === selectedModelId);
  const sortedModelOptions = [...modelOptions].sort((a, b) => {
    const byModel = (a.model ?? "").localeCompare(b.model ?? "");
    if (byModel !== 0) return byModel;
    return (a.unit_type ?? "").localeCompare(b.unit_type ?? "");
  });

  async function load() {
    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/model?page=${page}&limit=${itemsPerPage}&keyword=${encodeURIComponent(search)}`);
      if (result.error || !Array.isArray(result.data)) throw new Error(result.error === "Not Found" ? "Endpoint repair tidak ditemukan. Pastikan backend sudah dimulai ulang." : result.error || "Gagal memuat data repair");
      setRows(result.data);
      setTotal(result.total || 0);
      setError("");
    } catch (err) { setError(err.message || "Gagal memuat data repair"); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [page, itemsPerPage, search]);

  async function openCreate(row = null) {
    setCreateModel(row);
    setSelectedModelId("");
    setFormKey((value) => value + 1);
    dialogRef.current?.showModal();
    if (row) return;
    setModelsLoading(true);
    try {
      const options = [];
      let modelPage = 1;
      let totalPages = 1;
      do {
        const result = await fetchWithAuth(`${apiBaseUrl}/model?page=${modelPage}&limit=100`);
        if (result.error || !Array.isArray(result.data)) throw new Error(result.error || "Gagal memuat model");
        options.push(...result.data);
        totalPages = result.totalPages || 1;
        modelPage += 1;
      } while (modelPage <= totalPages);
      setModelOptions(options);
    } catch (err) { setError(err.message); }
    finally { setModelsLoading(false); }
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true); setError(""); setMessage("");
    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/repair`, { method: "POST", body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), collectdate: todayISO() }) });
      if (result.error) throw new Error(result.error);
      form.reset();
      setSelectedModelId("");
      dialogRef.current?.close();
      setFormKey((value) => value + 1);
      setMessage("Data repair berhasil disimpan.");
      await load();
    } catch (err) { setError(err.message || "Gagal menyimpan data repair"); }
    finally { setSaving(false); }
  }

  const columns = [
    { key: "index", label: "No", sortable: false, render: (_, __, ___, index) => (page - 1) * itemsPerPage + index + 1 },
    {
      key: "model",
      label: "Model",
      filterable: true,
      searchable: true,
      filterValue: (value, row) => displayModel(value, row.unit_type),
      // Unit type tampil sebagai badge di samping nama model (sama seperti
      // datascans) — tidak ada kolom Unit type terpisah.
      render: (value, row) =>
        value ? (
          <div className="flex items-center gap-2">
            <span>{value}</span>
            {row.unit_type && (
              <span className={badgeClass(row.unit_type)}>{row.unit_type}</span>
            )}
          </div>
        ) : (
          "-"
        ),
    },
    { key: "brand", label: "Brand", filterable: true },
    { key: "product", label: "Product", filterable: true },
    {
      key: "id", label: "Aksi", sortable: false, align: "right",
      render: (_, row) => <div className="flex gap-2 justify-end"><Button variant="secondary" size="sm" icon={Eye} iconOnly
        aria-label={`Detail repair ${row.model || "-"} batch ${row.batch || "-"}`}
        onClick={() => router.push(`/manage/repairs/detail?model=${encodeURIComponent(row.model || "")}`)}>Detail</Button>
        <Button variant="secondary" size="sm" icon={Plus} iconOnly aria-label={`Tambah repair ${row.model || ""}`} onClick={() => openCreate(row)}>Tambah repair</Button></div>,
    },
  ];
  return <PageContainer title="Repair" actions={<BtnCreate onClick={() => openCreate()} />}>
    {error && <AlertError text={error} />}
    {message && <AlertSuccess text={message} />}
    <DataTable columns={columns} data={rows} isLoading={loading} rowKey="id"
      searchValue={search} onSearchChange={(value) => { setSearch(value); setPage(1); }}
      currentPage={page} totalPages={Math.max(1, Math.ceil(total / itemsPerPage))} onPageChange={setPage}
      itemsPerPage={itemsPerPage} onItemsPerPageChange={(value) => { setItemsPerPage(value); setPage(1); }}
      totalItems={total} showPagination={true} allowSort={false}
      emptyMessage="Tidak ada data repair" />

    <dialog ref={dialogRef} className="modal modal-bottom sm:modal-middle">
      <div className="modal-box rounded-[28px] max-w-3xl overflow-visible">
        <h3 className="text-lg font-bold mb-4">{createModel ? `Tambah repair — ${createModel.model}` : "Tambah data repair"}</h3>
        <form key={formKey} onSubmit={submit} className="flex flex-col gap-4">
          {createModel ? (
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Input name="model" label="Model" value={createModel.model || ""} readOnly required />
              </div>
              {createModel.unit_type && (
                <span className={badgeClass(createModel.unit_type)}>{createModel.unit_type}</span>
              )}
            </div>
          ) : (
            <>
              {/* value = id baris master (model+unit_type); nama model dikirim
                  lewat input terpisah karena endpoint /repair hanya
                  menyimpan nama model, bukan id master. */}
              <Select
                label="Model"
                value={selectedModelId}
                onChange={(event) => setSelectedModelId(event.target.value)}
                searchable
                searchPlaceholder="Cari model..."
                required
                disabled={modelsLoading}
              >
                <option value="">{modelsLoading ? "Memuat model..." : "Pilih model"}</option>
                {sortedModelOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    <span>{item.model}</span>
                    {item.unit_type && (
                      <span className={badgeClass(item.unit_type)}>{item.unit_type}</span>
                    )}
                  </option>
                ))}
              </Select>
              <input type="hidden" name="model" value={selectedModelRow?.model ?? ""} />
            </>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.filter(([name]) => name !== "model" && name !== "created_at").map(([name, label, required]) =>
              <Input key={name} name={name} label={label} required={name !== "po_number" && name !== "boardcode"} placeholder={`Masukkan ${label.toLowerCase()}`} maxLength={255} />)}
          </div>
          <div className="modal-action mt-2 flex justify-end gap-2">
            <Button type="button" variant="secondary" icon={X} onClick={() => dialogRef.current?.close()}>Batal</Button>
            <Button type="submit" variant="primary" icon={Check} disabled={saving || modelsLoading}>{saving ? "Menyimpan..." : "Simpan"}</Button>
          </div>
        </form>
      </div>
      <form method="dialog" className="modal-backdrop"><button>Tutup</button></form>
    </dialog>
  </PageContainer>;
}
