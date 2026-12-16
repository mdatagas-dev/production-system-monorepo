"use client";
import { useEffect, useState } from "react";
import AlertError from "../alert/error";
import FormCard from "@/components/common/FormCard";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import apiBaseUrl from "@/lib/urlEndPoint";
import fetchWithAuth from "@/lib/fetchWithAuth";
import { badgeClass } from "@/lib/categories";
import { useLanguage } from "@/hooks/useLanguage";

const bomKey = (row) => JSON.stringify([row.model, row.order_number, row.po_number]);

// unit_type ODU/CASSETTE/PORTABLE semuanya memakai field "PCB ODU / PORTABLE".
// Aturan yang sama dengan formBomlist.
const ODU_LIKE_UNITS = new Set(["ODU", "CASSETTE", "PORTABLE"]);

// Field PCB yang relevan mengikuti tipe unit baris model terpilih — aturan
// yang sama dengan formBomlist: IDU hanya PCB IDU, ODU/CASSETTE/PORTABLE
// hanya PCB ODU, model tanpa pembagian unit (mis. Washing Machine) hanya PCB
// WM. Sebelum model dipilih, ketiganya tetap ditampilkan supaya tidak ada
// data yang tersembunyi secara keliru.
export function pcbFieldVisibility({ valModel, valUnitType }) {
  if (!valModel) {
    return { showPcbIdu: true, showPcbOdu: true, showPcbWm: true };
  }
  if (!valUnitType) {
    // baris model terpilih tanpa unit_type = model tanpa pembagian unit
    return { showPcbIdu: false, showPcbOdu: false, showPcbWm: true };
  }
  if (valUnitType === "IDU") {
    return { showPcbIdu: true, showPcbOdu: false, showPcbWm: false };
  }
  if (ODU_LIKE_UNITS.has(valUnitType)) {
    return { showPcbIdu: false, showPcbOdu: true, showPcbWm: false };
  }
  return { showPcbIdu: true, showPcbOdu: true, showPcbWm: true };
}

export default function FormRegist({
  handleModel,

  onSubmit,
  initialData = {},
  load,
  isEditing = false,
}) {
  const { lang = "id", t = (k, d) => d } =
    (typeof useLanguage === "function" ? useLanguage() : null) || {};
  const [user, setUser] = useState(null);
  const [modals, setModals] = useState([]);
  const [lines, setLines] = useState([]);
  const [bomlist, setBomlist] = useState([]);
  const [showLineList, setShowLineList] = useState(false);
  const [bomLoading, setBomLoading] = useState(true);
  const [bomError, setBomError] = useState(false);
  const [modelError, setModelError] = useState(null);
  // Setiap opsi adalah satu baris master model (id unik per
  // model+unit_type), bukan model dasar — supaya tipe unit ikut terpilih
  // begitu model dipilih, tanpa Select "Unit type" terpisah.
  const [selectedModelId, setSelectedModelId] = useState("");
  const [valLines, setValLines] = useState(initialData.subline || "");
  const [selectedBomKey, setSelectedBomKey] = useState(
    initialData.order_number ? bomKey(initialData) : "",
  );

  const selectedRow = modals.find((item) => item.id === selectedModelId);
  const valModel = selectedRow?.model ?? "";
  const valUnitType = selectedRow?.unit_type ?? "";

  const sortedModels = [...modals].sort((a, b) => {
    const byModel = (a.model ?? "").localeCompare(b.model ?? "");
    if (byModel !== 0) return byModel;
    return (a.unit_type ?? "").localeCompare(b.unit_type ?? "");
  });

  const fetchModel = async () => {
    const endPoint = `${apiBaseUrl}/model?limit=999`;
    const endPointLine = `${apiBaseUrl}/line`;
    const endPointBomlist = `${apiBaseUrl}/bomlist?limit=999`;
    try {
      const result = await fetchWithAuth(endPoint);

      // console.log("endpoint model", result);
      if (result.error) {
        console.log(result.error);
      }

      const resultLine = await fetchWithAuth(endPointLine);
      // console.log("endpoint line", resultLine);
      if (resultLine.error) {
        console.log(resultLine.error);
      }

      const allBoms = [];
      let page = 1;
      let totalPages = 1;
      do {
        const resultBomlist = await fetchWithAuth(`${endPointBomlist}&page=${page}`);
        if (resultBomlist.error || !Array.isArray(resultBomlist.data)) {
          throw new Error("BOM list could not be loaded");
        }
        allBoms.push(...resultBomlist.data);
        totalPages = Number(resultBomlist.totalPages) || 1;
        page += 1;
      } while (page <= totalPages);

      setModals(result.data || []);
      setLines(resultLine.data || []);
      setBomlist(allBoms);
      handleModel(result.data || []);
      // handleLine(resultLine.data || []);
    } catch (error) {
      console.log(error.message);
      setBomError(true);
    } finally {
      setBomLoading(false);
    }
  };

  const handleChangeLines = (e) => {
    const newValue = e.target.value;
    setValLines(newValue);

    // cek apakah value ada di option
    const valid = lines.some((item) => item.line === newValue);
    if (!valid) {
      console.warn("Input tidak sesuai option!");
    }
  };

  // Field PCB mengikuti tipe unit baris model terpilih — aturan yang sama
  // dengan formBomlist.
  const { showPcbIdu, showPcbOdu, showPcbWm } = pcbFieldVisibility({
    valModel,
    valUnitType,
  });

  const filteredLines = valLines
    ? lines.filter((item) =>
        item.line?.toLowerCase().includes(valLines.toLowerCase()),
      )
    : lines;

  // The API matches this exact tuple; duplicate BOM rows share one option.
  const bomOptions = [...new Map(
    bomlist
      .filter((item) => item.model === valModel && item.order_number && item.po_number)
      .map((item) => [bomKey(item), item]),
  ).values()];
  const selectedBom = bomOptions.find((item) => bomKey(item) === selectedBomKey);
  const bomHint = bomLoading
    ? (lang === "en" ? "Loading BOMs..." : "Memuat BOM...")
    : bomError
      ? (lang === "en" ? "Could not load BOMs. Reload the page." : "Gagal memuat BOM. Muat ulang halaman.")
      : !valModel
        ? (lang === "en" ? "Select a model first." : "Pilih model terlebih dahulu.")
        : bomOptions.length === 0
          ? (lang === "en" ? "No BOM for this model. Add it in Master → Bomlists." : "Belum ada BOM untuk model ini. Tambahkan di Master → Bomlists.")
          : isEditing && !selectedBom
            ? (lang === "en" ? "Select an active BOM for this registration." : "Pilih BOM aktif untuk registrasi ini.")
            : (lang === "en" ? "Batch and PO Number follow the selected BOM." : "Batch dan PO Number mengikuti BOM yang dipilih.");

  // Mode edit: begitu master model termuat, pilih baris master yang cocok
  // dengan model + unit_type tersimpan (barisnya unik per pasangan itu).
  useEffect(() => {
    if (!initialData?.model || selectedModelId || modals.length === 0) return;
    const rows = modals.filter((item) => item.model === initialData.model);
    if (rows.length === 0) return;

    const matched =
      rows.find((row) => (row.unit_type ?? "") === (initialData.unit_type ?? "")) ??
      rows[0];
    setSelectedModelId(matched.id);
  }, [initialData, modals, selectedModelId]);

  useEffect(() => {
    if (load) {
      fetchModel();
    }
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUser(JSON.parse(storedUser).id);
    }
  }, []);
  // Guard seperti formBomlist: Select-nya required, tapi validasi native
  // tidak selalu jalan pada kasus kosong, jadi divalidasi ulang di sini.
  const handleSubmit = (e) => {
    if (!valModel) {
      e.preventDefault();
      setModelError(lang === "en" ? "Model must be selected" : "Model wajib dipilih");
      return;
    }
    if (!selectedBom) {
      e.preventDefault();
      setModelError(lang === "en" ? "Select a BOM before saving" : "Pilih BOM sebelum menyimpan");
      return;
    }
    setModelError(null);
    onSubmit(e);
  };

  return (
    <div className="w-full py-2">
      {modelError && <AlertError text={modelError} />}
      <div className="flex w-full">
        <FormCard
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
            }
          }}
        >
          <div className="mb-5 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex items-start gap-3" htmlFor="is_rework">
              <input
                id="is_rework"
                name="is_rework"
                type="checkbox"
                className="toggle mt-0.5 shrink-0"
                defaultChecked={initialData.is_rework ?? false}
                disabled={isEditing}
              />
              <span>
                {lang === "en" ? "Rework mode" : "Mode rework"}
                {isEditing && (
                  <span className="block text-sm text-ink-soft">
                    {lang === "en" ? "Mode cannot be changed" : "Mode tidak dapat diubah"}
                  </span>
                )}
              </span>
            </label>
            <label className="flex items-start gap-3" htmlFor="use_scale">
              <input
                id="use_scale"
                name="use_scale"
                type="checkbox"
                className="toggle mt-0.5 shrink-0"
                defaultChecked={initialData.use_scale ?? false}
              />
              <span>
                {lang === "en" ? "Use scale" : "Gunakan timbangan"}
                <span className="block text-sm text-ink-soft">
                  {lang === "en"
                    ? "Only for this registration. Weight limits come from the selected model."
                    : "Hanya untuk registrasi ini. Batas berat mengikuti model yang dipilih."}
                </span>
              </span>
            </label>
          </div>
          <div className="grid w-full grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="hidden">
              <Input
                label="PIC"
                defaultValue={user || ""}
                type="text"
                name="userid"
                required
              />
            </div>

            {/* value = id baris master (model+unit_type), bukan nama model —
                supaya tipe unit sudah terpilih begitu model dipilih. Nama
                model & unit_type dikirim lewat input terpisah karena endpoint
                registscan hanya mengenal keduanya, bukan id master. */}
            <div>
              <Select
                label="Model"
                value={selectedModelId}
                onChange={(e) => {
                  const nextModel = modals.find((item) => item.id === e.target.value);
                  if (nextModel?.model !== valModel) setSelectedBomKey("");
                  setSelectedModelId(e.target.value);
                  setModelError(null);
                }}
                searchable
                searchPlaceholder={lang === "en" ? "Search model..." : "Cari model..."}
                required
              >
                <option value="" disabled>
                  {lang === "en" ? "Select model" : "Pilih model"}
                </option>
                {sortedModels.map((item) => (
                  <option key={item.id} value={item.id}>
                    <span>{item.model}</span>
                    {item.unit_type && (
                      <span className={badgeClass(item.unit_type)}>
                        {item.unit_type}
                      </span>
                    )}
                  </option>
                ))}
              </Select>
              <input type="hidden" name="model" value={valModel} />
              {/* Dirrender hanya saat terisi — mereplikasi bentuk payload lama
                  (model tanpa unit type dulu tidak mengirim key unit_type). */}
              {valUnitType && (
                <input type="hidden" name="unit_type" value={valUnitType} />
              )}
            </div>

            <div>
              <div className="relative">
                <Input
                  label="Line"
                  type="text"
                  name="subline"
                  placeholder={lang === "en" ? "Enter line" : "Masukkan line"}
                  value={valLines}
                  onChange={handleChangeLines}
                  onFocus={() => setShowLineList(true)}
                  onBlur={() => setTimeout(() => setShowLineList(false), 150)}
                  autoComplete="off"
                  required
                />
                {showLineList && filteredLines.length > 0 && (
                  <ul className="absolute z-30 w-full max-h-52 overflow-y-auto bg-surface-container-high rounded-[12px] shadow-md mt-1 py-2">
                    {filteredLines.slice(0, 20).map((item) => (
                      <li
                        key={item.id}
                        onMouseDown={() => {
                          setValLines(item.line);
                          setShowLineList(false);
                        }}
                        className="px-3 py-2 text-[14px] cursor-pointer hover:bg-indigo-100"
                      >
                        {item.line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div>
              <Select
                label="BOM"
                value={selectedBom ? selectedBomKey : ""}
                onChange={(e) => {
                  setSelectedBomKey(e.target.value);
                  setModelError(null);
                }}
                disabled={!valModel || bomLoading || bomError || bomOptions.length === 0}
                placeholder={lang === "en" ? "Select BOM" : "Pilih BOM"}
                searchable
                searchPlaceholder={lang === "en" ? "Search batch or PO..." : "Cari batch atau PO..."}
                hint={bomHint}
                required
              >
                {bomOptions.map((item) => (
                  <option key={bomKey(item)} value={bomKey(item)}>
                    {`Batch ${item.order_number} · PO ${item.po_number}`}
                  </option>
                ))}
              </Select>
            </div>
            <input type="hidden" name="order_number" value={selectedBom?.order_number || ""} />
            <input type="hidden" name="po_number" value={selectedBom?.po_number || ""} />
            {[
              {
                name: "plan",
                label: t("common.plan", "Plan").toUpperCase(),
                type: "number",
                placeholder: lang === "en" ? "Enter plan" : "Masukkan plan",
                initialData: initialData.plan,
                require: true,
              },
              {
                name: "shift",
                label: "SHIFT",
                type: "number",
                placeholder: lang === "en" ? "Enter shift" : "Masukkan shift",
                initialData: initialData.shift,
                require: true,
              },
              {
                name: "sn",
                label: "Serial Number",
                type: "text",
                placeholder:
                  lang === "en"
                    ? "Enter serial number"
                    : "Masukkan serial number",
                initialData: initialData.sn,
                require: false,
              },
              {
                name: "pcb_odu",
                label: "PCB ODU / PORTABLE",
                type: "text",
                placeholder:
                  lang === "en" ? "Enter pcb odu" : "Masukkan pcb odu",
                initialData: initialData.pcb_odu,
                require: false,
              },
              {
                name: "pcb_wm",
                label: "PCB WM",
                type: "text",
                placeholder:
                  lang === "en" ? "Enter pcb wm" : "Masukkan pcb wm",
                initialData: initialData.pcb_wm,
                require: false,
              },
              {
                name: "frame_pcb",
                label: "FRAME PCB",
                type: "text",
                placeholder:
                  lang === "en" ? "Enter frame pcb" : "Masukkan frame pcb",
                initialData: initialData.frame_pcb,
                require: false,
              },
              {
                name: "sn_motor",
                label: "MOTOR",
                type: "text",
                placeholder:
                  lang === "en" ? "Enter motor" : "Masukkan motor",
                initialData: initialData.sn_motor,
                require: false,
              },
              {
                name: "pcb_idu",
                label: "PCB IDU",
                type: "text",
                placeholder:
                  lang === "en" ? "Enter pcb idu" : "Masukkan pcb idu",
                initialData: initialData.pcb_idu,
                require: false,
              },
              {
                name: "sn_carton",
                label: t("common.carton", "Carton").toUpperCase(),
                type: "text",
                placeholder:
                  lang === "en" ? "Enter carton" : "Masukkan carton",
                initialData: initialData.sn_carton,
                require: false,
              },
              {
                name: "sn_accessories",
                label: t("common.accessories", "Accessories").toUpperCase(),
                type: "text",
                placeholder:
                  lang === "en"
                    ? "Enter accessories"
                    : "Masukkan accessories",
                initialData: initialData.sn_accessories,
                require: false,
              },
            ]
              // Field PCB yang tidak relevan untuk tipe unit tidak dirender
              // sama sekali, supaya tidak ikut terkirim di FormData dan tidak
              // menimpa data lama — pola yang sama dengan formBomlist.
              .filter((item) => {
                if (item.name === "pcb_idu") return showPcbIdu;
                if (item.name === "pcb_odu") return showPcbOdu;
                if (item.name === "pcb_wm") return showPcbWm;
                return true;
              })
              .map((item) => {
              return (
                <Input
                  key={item.name}
                  label={item.label}
                  type={item.type}
                  placeholder={item.placeholder}
                  name={item.name}
                  defaultValue={item.initialData}
                  required={item.require}
                />
              );
            })}
          </div>
        </FormCard>
      </div>
    </div>
  );
}
