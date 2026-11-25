"use client";

import AlertError from "../alert/error";
import { useEffect, useState } from "react";
import FormCard from "@/components/common/FormCard";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { badgeClass } from "@/lib/categories";
import { useLanguage } from "@/hooks/useLanguage";

// unit_type ODU/CASSETTE/PORTABLE semuanya memakai field "PCB ODU / PORTABLE".
const ODU_LIKE_UNITS = new Set(["ODU", "CASSETTE", "PORTABLE"]);

export default function FormBomlistPage({ onSubmit, initialData = {} }) {
  const { lang, t } = useLanguage();
  // Setiap opsi adalah satu baris master model (id-nya unik per
  // model+unit_type), bukan model dasar — supaya model yang punya beberapa
  // tipe unit (mis. IDU & ODU) bisa dipilih tipenya langsung dari sini.
  const [selectedModelId, setSelectedModelId] = useState("");
  const [modelError, setModelError] = useState(null);
  const [modals, setModals] = useState([]);

  const selectedRow = modals.find((item) => item.id === selectedModelId);
  const valModel = selectedRow?.model ?? "";
  const valUnitType = selectedRow?.unit_type ?? "";
  const isWashingMachineModel = Boolean(selectedRow) && !valUnitType;

  const sortedModels = [...modals].sort((a, b) => {
    const byModel = (a.model ?? "").localeCompare(b.model ?? "");
    if (byModel !== 0) return byModel;
    return (a.unit_type ?? "").localeCompare(b.unit_type ?? "");
  });

  // Field PCB yang relevan mengikuti tipe unit model: IDU hanya PCB IDU, ODU/
  // CASSETTE/PORTABLE hanya PCB ODU, Washing Machine hanya PCB WM. Sebelum
  // model dipilih, ketiganya tetap ditampilkan supaya tidak ada data yang
  // tersembunyi secara keliru.
  let showPcbIdu = true;
  let showPcbOdu = true;
  let showPcbWm = true;
  if (isWashingMachineModel) {
    showPcbIdu = false;
    showPcbOdu = false;
  } else if (valUnitType === "IDU") {
    showPcbOdu = false;
    showPcbWm = false;
  } else if (ODU_LIKE_UNITS.has(valUnitType)) {
    showPcbIdu = false;
    showPcbWm = false;
  }

  const handleSubmit = (e) => {
    if (!valModel) {
      e.preventDefault();
      setModelError("Model wajib dipilih");
      return;
    }

    setModelError(null);
    onSubmit(e);
  };

  useEffect(() => {
    const endPointModel = `${apiBaseUrl}/model?limit=999`;
    const fetchModel = async () => {
      try {
        const result = await fetchWithAuth(endPointModel);
        if (result.error) {
          console.log(result.error);
        }
        setModals(result.data);
      } catch (error) {
        console.log(error);
      }
    };
    fetchModel();
  }, []);

  // Mode edit: begitu master model termuat, cari baris yang cocok dengan
  // model yang tersimpan. Kalau model itu punya beberapa tipe unit, tebak
  // dari field PCB mana yang sudah terisi.
  useEffect(() => {
    if (!initialData?.model || selectedModelId || modals.length === 0) return;
    const rows = modals.filter((item) => item.model === initialData.model);
    if (rows.length === 0) return;

    let matched = rows[0];
    if (rows.length > 1) {
      if (initialData.pcb_idu) {
        matched = rows.find((row) => row.unit_type === "IDU") ?? matched;
      } else if (initialData.pcb_odu) {
        matched =
          rows.find((row) => ODU_LIKE_UNITS.has(row.unit_type)) ?? matched;
      }
    }
    setSelectedModelId(matched.id);
  }, [initialData, modals, selectedModelId]);

  const field = [
    {
      label: "Order Number",
      name: "order_number",
      placeholder:
        lang === "en" ? "Enter order number" : "Masukkan order number",
      defaultValue: initialData.order_number,
    },
    {
      label: "PO Number",
      name: "po_number",
      placeholder: lang === "en" ? "Enter po number" : "Masukkan po number",
      defaultValue: initialData.po_number,
      required: true,
    },

    {
      label: "SN",
      name: "sn",
      placeholder:
        lang === "en"
          ? "Enter unit serial number"
          : "Masukkan serial number unit",
      defaultValue: initialData.sn,
    },
    {
      label: "PCB IDU",
      name: "pcb_idu",
      placeholder: lang === "en" ? "Enter pcb idu" : "Masukkan pcb idu",
      defaultValue: initialData.pcb_idu,
    },
    {
      label: "PCB ODU / PORTABLE",
      name: "pcb_odu",
      placeholder: lang === "en" ? "Enter pcb odu" : "Masukkan pcb odu",
      defaultValue: initialData.pcb_odu,
    },
    {
      label: "PCB WM",
      name: "pcb_wm",
      placeholder: lang === "en" ? "Enter pcb wm" : "Masukkan pcb wm",
      defaultValue: initialData.pcb_wm,
    },
    {
      label: "FRAME PCB",
      name: "frame_pcb",
      placeholder: lang === "en" ? "Enter frame pcb" : "Masukkan frame pcb",
      defaultValue: initialData.frame_pcb,
    },
    {
      label: "MOTOR",
      name: "sn_motor",
      placeholder: lang === "en" ? "Enter motor" : "Masukkan motor",
      defaultValue: initialData.sn_motor,
    },
    {
      label: t("common.accessories", "Aksesoris").toUpperCase(),
      name: "sn_accessories",
      placeholder:
        lang === "en" ? "Enter accessories" : "Masukkan accessories",
      defaultValue: initialData.sn_accessories,
    },
    {
      label: t("common.carton", "Karton").toUpperCase(),
      name: "sn_carton",
      placeholder: lang === "en" ? "Enter carton" : "Masukkan carton",
      defaultValue: initialData.sn_carton,
    },
  ];

  // Field PCB yang tidak relevan untuk tipe unit terpilih tidak dirender sama
  // sekali, supaya tidak ikut terkirim di FormData dan tidak menimpa data
  // lama yang tidak berhubungan.
  const visibleFields = field.filter((item) => {
    if (item.name === "pcb_idu") return showPcbIdu;
    if (item.name === "pcb_odu") return showPcbOdu;
    if (item.name === "pcb_wm") return showPcbWm;
    return true;
  });

  return (
    <div className="w-full h-full">
      {modelError && <AlertError text={modelError} />}
      <FormCard onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* value = id baris master (model+unit_type), bukan nama model —
              supaya tipe unit sudah terpilih begitu model dipilih. Nama model
              dikirim lewat hidden input terpisah, karena endpoint bomlist
              hanya mengenal `model`, bukan id master. */}
          <Select
            label="Model"
            value={selectedModelId}
            onChange={(e) => setSelectedModelId(e.target.value)}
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

          {visibleFields.map((item) => (
            <Input
              key={item.name}
              label={item.label}
              type="text"
              name={item.name}
              placeholder={item.placeholder}
              defaultValue={item.defaultValue}
              required={item.required}
            />
          ))}
        </div>
      </FormCard>
    </div>
  );
}
