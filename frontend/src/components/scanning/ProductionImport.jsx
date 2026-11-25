"use client";

import { useEffect, useRef, useState } from "react";
import * as XLSX from "sheetjs-style";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useLanguage } from "@/hooks/useLanguage";
import DataTable from "@/components/DataTable";
import BtnBack from "@/components/btn/btnBack";
import { PageContainer } from "@/components/layout/PageContainer";
import Button from "@/components/common/Button";
import { Upload, RotateCcw, Square, Play } from "lucide-react";

const STATUS_STYLE = {
  pending: "bg-surface-container text-on-surface-variant",
  uploading: "bg-primary-container text-on-primary-container",
  success: "bg-success/10 text-success",
  error: "bg-error-container text-on-error-container",
};

// Kolom yang dikenali backend (POST /rdps/post). Kolom di luar daftar ini
// diabaikan server, jadi lebih baik ketahuan di sini daripada datanya diam-diam
// kosong. Semua scan komponen mengikuti alur recordscan yang sama dan wajib
// membawa kolom "sn".
const SCAN_COLUMNS = [
  "sn",
  "sn_motor",
  "pcb_idu",
  "pcb_odu",
  "pcb_wm",
  "frame_pcb",
  "sn_carton",
  "sn_accessories",
];

// Nama kolom lama -> kolom sekarang. File lama tetap bisa dipakai asal isinya
// diarahkan ke kolom yang benar.
const LEGACY_COLUMNS = { sn_box: "pcb_odu" };

// Dikirim template tapi memang tidak dipakai server
const TOLERATED_COLUMNS = ["pn_carton"];

export default function ProductionImport({ registration: initialRegistration, embedded = false, onBusyChange }) {
  const { lang } = useLanguage();
  const text = (id, en) => lang === "en" ? en : id;
  const fileRef = useRef(null);
  const stopRef = useRef(false); // flag untuk hentikan loop saat user klik {text("Hentikan", "Stop")}

  const [registration, setRegistration] = useState(initialRegistration || null);
  const [headersData, setHeadersData] = useState([]);
  const [rows, setRows] = useState([]); // [{ data, status, message }]
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [alert, setAlert] = useState(null); // { type, msg }
  const [columnInfo, setColumnInfo] = useState(null); // { mapped, unknown }

  useEffect(() => { onBusyChange?.(loading); }, [loading, onBusyChange]);

  useEffect(() => {
    if (initialRegistration) return;
    const idRegist = sessionStorage.getItem("id_regist");
    if (!idRegist) {
      setAlert({
        type: "error",
        msg: text("Pilih registrasi dulu dari halaman Scanning", "Select a registration from Scanning first"),
      });
      return;
    }
    fetchWithAuth(`${apiBaseUrl}/rdps/scan`, {
      headers: { idregist: idRegist },
    })
      .then((result) => {
        if (!result.validation)
          throw new Error(result.error || text("Gagal memuat registrasi", "Failed to load registration"));
        setRegistration(result.validation);
      })
      .catch((error) => setAlert({ type: "error", msg: error.message }));
  }, []);

  const handleFile = (e) => {
    const id_regist = registration?.id;
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    setRows([]); setHeadersData([]); setColumnInfo(null); setProgress({ done: 0, total: 0 });
    reader.onerror = () => setAlert({ type: "error", msg: text("Gagal membaca file Excel", "Failed to read the Excel file") });
    reader.onload = (event) => {
      try {
      const data = new Uint8Array(event.target.result);
      const workbook = XLSX.read(data, { type: "buffer", cellDates: true });
      const sheetName = workbook.SheetNames[0];
      const workSheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(workSheet, {
        raw: false,
        dateNF: "yyyy-mm-dd",
        defval: null,
      });

      if (!jsonData.length) {
        setAlert({ type: "error", msg: text("File kosong atau tidak terbaca", "File is empty or unreadable") });
        return;
      }

      // Susun tiap baris hanya dari kolom yang dikenal: kolom resmi dulu,
      // lalu kolom lama (sn_box) mengisi kolom baru yang masih kosong.
      const mapped = new Set();
      const unknown = new Set();

      const rowsData = jsonData.map((source) => {
        const data = { id_regist };

        for (const column of SCAN_COLUMNS) {
          if (source[column] !== undefined) data[column] = source[column];
        }

        for (const [key, value] of Object.entries(source)) {
          if (SCAN_COLUMNS.includes(key) || TOLERATED_COLUMNS.includes(key)) {
            continue;
          }

          const target = LEGACY_COLUMNS[key];

          if (!target) {
            unknown.add(key);
            continue;
          }

          mapped.add(key);
          const empty =
            data[target] === undefined ||
            data[target] === null ||
            data[target] === "";
          if (empty) data[target] = value;
        }

        return { data, status: "pending", message: "" };
      });

      if (!SCAN_COLUMNS.some((column) => column in rowsData[0].data)) {
        setAlert({
          type: "error",
          msg: text("Tidak ada kolom yang dikenal. Gunakan judul kolom dari Template Excel.", "No recognized columns. Use the column headers from Template Excel."),
        });
        return;
      }

      const hasSnColumn = rowsData[0].data.sn !== undefined;
      if (!hasSnColumn) {
        setAlert({
          type: "error",
          msg: text("Kolom SN wajib ada di file", "The file must include an SN column"),
        });
        return;
      }

      setColumnInfo({ mapped: [...mapped], unknown: [...unknown] });
      setHeadersData(
        SCAN_COLUMNS.filter((column) => column in rowsData[0].data),
      );
      setRows(rowsData);
      setProgress({ done: 0, total: jsonData.length });
      setAlert(null);
      } catch { setAlert({ type: "error", msg: text("File Excel tidak valid atau tidak terbaca", "The Excel file is invalid or unreadable") }); }
    };
    reader.readAsArrayBuffer(file);
  };

  // kirim satu baris ke endpoint, return true kalau sukses
  const sendRow = async (index, rowData) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], status: "uploading", message: "" };
      return next;
    });

    try {
      const result = await fetchWithAuth(`${apiBaseUrl}/rdps/post`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rowData),
      });

      if (result.error) {
        setRows((prev) => {
          const next = [...prev];
          next[index] = {
            ...next[index],
            status: "error",
            message: result.error,
          };
          return next;
        });
        return false;
      }

      setRows((prev) => {
        const next = [...prev];
        next[index] = {
          ...next[index],
          status: "success",
          message: result.message || "OK",
        };
        return next;
      });
      return true;
    } catch (err) {
      setRows((prev) => {
        const next = [...prev];
        next[index] = {
          ...next[index],
          status: "error",
          message: text("Gagal terhubung ke server", "Failed to connect to the server"),
        };
        return next;
      });
      return false;
    }
  };

  // upload satu per satu mulai dari startIndex, berhenti otomatis kalau ada yang gagal
  const runUpload = async (startIndex) => {
    setLoading(true);
    stopRef.current = false;
    setAlert(null);

    for (let i = startIndex; i < rows.length; i++) {
      if (stopRef.current) break;

      const ok = await sendRow(i, rows[i].data);
      setProgress((p) => ({ ...p, done: i + 1 }));

      if (!ok) {
        setAlert({
          type: "error",
          msg: text(`Impor berhenti di baris ${i + 1}. Perbaiki data lalu lanjutkan.`, `Import stopped at row ${i + 1}. Correct the data and resume.`),
        });
        setLoading(false);
        return;
      }
    }

    setLoading(false);
    if (!stopRef.current) {
      setAlert({ type: "success", msg: text("Semua data berhasil diimpor", "All data imported successfully") });
    }
  };

  const handleUploadAll = () => {
    const first = rows.findIndex(row => row.status !== "success");
    if (first >= 0 && !loading) runUpload(first);
  };

  const handleResume = () => {
    const idx = rows.findIndex((r) => r.status !== "success");
    if (idx === -1) return;
    runUpload(idx);
  };

  const handleStop = () => {
    stopRef.current = true;
  };

  const handleReset = () => {
    setHeadersData([]);
    setRows([]);
    setProgress({ done: 0, total: 0 });
    setAlert(null);
    setColumnInfo(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const hasFailedRow = rows.some((r) => r.status === "error");
  const allDone = rows.length > 0 && rows.every((r) => r.status === "success");

  // Columns follow the uploaded sheet, so they are rebuilt whenever its headers
  // change. Rows carry no id, so the row index doubles as the key.
  const previewColumns = [
    {
      key: "__index",
      label: "#",
      width: "56px",
      render: (_, __, ___, index) => index + 1,
    },
    {
      key: "status",
      label: "Status",
      render: (value) => (
        <span
          className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-medium ${STATUS_STYLE[value]}`}
        >
          {({ pending: text("Menunggu", "Pending"), uploading: text("Mengimpor", "Importing"), success: text("Berhasil", "Success"), error: text("Gagal", "Failed") })[value] || value}
        </span>
      ),
    },
    ...headersData.map((header) => ({
      key: header,
      label: header,
      render: (_, row) => String(row.data?.[header] ?? "—"),
    })),
    { key: "message", label: text("Pesan", "Message"), render: (value) => value || "" },
  ];

  const Container = embedded ? "div" : PageContainer;
  const containerProps = embedded ? { className: "flex min-h-0 flex-col overflow-hidden [&>*]:shrink-0" } : {
      title: `${text("Impor Excel", "Import Excel")} ${registration?.is_rework ? "Rework" : "Production"}`,
      actions: (
        <BtnBack
          url={
            registration?.id
              ? `/manage/scannings/scan/${registration.id}`
              : "/manage/scannings"
          }
        />
      ),
  };
  return (
    <Container {...containerProps}>
      <div>
        <p className="mb-4 text-sm leading-relaxed text-on-surface-variant">
          {text("Impor data Excel dikirim satu per satu. Setiap baris menunggu respons server sebelum melanjutkan.", "Excel rows are imported one at a time, waiting for the server response before continuing.")}
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3 mb-4">
        <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-medium text-on-surface">
          {text("File Excel", "Excel file")}
        <input
          aria-label={text("Pilih file Excel", "Choose Excel file")}
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleFile}
          disabled={loading || !registration}
          className="w-full min-w-0 rounded-2xl border border-outline bg-surface px-3 py-2 text-sm text-on-surface file:mr-3 file:rounded-full file:border-0 file:bg-secondary-container file:px-4 file:py-2 file:text-sm file:font-medium file:text-on-secondary-container file:cursor-pointer focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
        />
        </label>
        {rows.length > 0 && (
          <Button
            onClick={handleReset}
            disabled={loading}
            variant="ghost"
            icon={RotateCcw}
          >
            Reset
          </Button>
        )}
      </div>

      {alert && (
        <div
          role="alert"
          className={`mb-4 px-4 py-3 rounded-2xl text-sm border ${
            alert.type === "error"
              ? "bg-error-container text-on-error-container border-error/20"
              : "bg-success/10 text-on-surface border-success/30"
          }`}
        >
          {alert.msg}
        </div>
      )}

      {columnInfo &&
        (columnInfo.mapped.length > 0 || columnInfo.unknown.length > 0) && (
          <div className="mb-4 space-y-2 px-4 py-3 rounded-2xl text-sm border border-outline-variant bg-surface-container text-on-surface-variant">
            {columnInfo.mapped.length > 0 && (
              <p>
                {text("Kolom lama dipetakan:", "Legacy columns mapped:")}{" "}
                {columnInfo.mapped
                  .map((column) => `${column} → ${LEGACY_COLUMNS[column]}`)
                  .join(", ")}
              </p>
            )}
            {columnInfo.unknown.length > 0 && (
              <p>
                {text("Kolom tidak dikenal akan diabaikan:", "Unknown columns will be ignored:")}{" "}
                {columnInfo.unknown.join(", ")}. {text("Perbaiki judul kolom bila diperlukan.", "Correct the column headers if needed.")}
              </p>
            )}
          </div>
        )}

      {rows.length > 0 && (
        <>
          <div className="flex items-center gap-3 mb-3 flex-wrap">
            <Button
              onClick={handleUploadAll}
              disabled={loading || allDone}
              icon={Upload}
              isLoading={loading}
            >
              {loading ? text("Mengimpor...", "Importing...") : text("Impor Semua", "Import All")}
            </Button>

            {hasFailedRow && !loading && (
              <Button
                onClick={handleResume}
                variant="secondary"
                icon={Play}
              >
                {text("Lanjutkan dari yang gagal", "Resume failed rows")}
              </Button>
            )}

            {loading && (
              <Button
                onClick={handleStop}
                variant="secondary"
                icon={Square}
              >
                {text("Hentikan", "Stop")}
              </Button>
            )}

            <span className="text-sm text-on-surface-variant" role="status">
              {progress.done}/{progress.total} {text("baris terkirim", "rows sent")}
            </span>
          </div>

          <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden mb-4">
            <div
              className="h-full bg-primary motion-safe:transition-all"
              style={{
                width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
              }}
            />
          </div>

          <div className="min-h-0 max-h-[45vh] shrink! overflow-auto overscroll-contain [&_.overflow-x-auto]:overflow-visible" role="region" aria-label={text("Pratinjau impor Excel", "Excel import preview")} tabIndex={0}>
          <DataTable
            columns={previewColumns}
            data={rows}
            allowSort={false}
            showSearch={false}
            showPagination={false}
            rowKey="__index"
            emptyMessage={text("Belum ada baris untuk diimpor", "No rows to import")}
          />
          </div>
        </>
      )}
    </Container>
  );
}
