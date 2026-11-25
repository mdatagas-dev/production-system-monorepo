"use client";

import BtnSave from "@/components/btn/btnSave";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { useLanguage } from "@/hooks/useLanguage";

// Every check below is the same OKE/NO dropdown, so they are described as data
// instead of repeating 15 near-identical <select> blocks.
const CHECKS = [
  { label: "SN", name: "sn", defaultKey: "sn" },
  { label: "Panel 2", name: "panel2", defaultKey: "panel2" },
  { label: "Back Plane", name: "bplane", defaultKey: "bplane" },
  { label: "Open Cell", name: "open_cell", defaultKey: "open_cell" },
  { label: "Front Cover", name: "front_cover", defaultKey: "front_cover" },
  { label: "Mainboard", name: "mainboard", defaultKey: "mainboard" },
  { label: "Powerboard", name: "power_board", defaultKey: "power_board" },
  { label: "T-CON", name: "t_con", defaultKey: "t_con" },
  { label: "Accessories", name: "sn_accessories", defaultKey: "sn_accessories" },
  { label: "Remote Control", name: "remote_control", defaultKey: "remote_control" },
  { label: "Bracket", name: "bracket", defaultKey: "bracket" },
  { label: "Stand L", name: "stand_l", defaultKey: "srand_l" },
  { label: "Stand M", name: "stand_m", defaultKey: "stand_m" },
  { label: "Stand R", name: "stand_r", defaultKey: "stand_r" },
  { label: "Cartoon", name: "pn_cartoon", defaultKey: "pn_cartoon" },
];

export default function FormScanView({ onSubmit, initialData = {} }) {
  const { lang = "id", t } = useLanguage();

  return (
    <form action="" onSubmit={onSubmit}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 w-full">
        <Input
          label="Line"
          name="line"
          type="text"
          placeholder={lang === "en" ? "Enter line" : "Masukkan line"}
          defaultValue={initialData.line || ""}
          required
        />
        <Input
          label="Model"
          name="model"
          type="text"
          placeholder={lang === "en" ? "Enter model" : "Masukkan model"}
          defaultValue={initialData.model || ""}
          required
        />

        {CHECKS.map(({ label, name, defaultKey }) => {
          let resolvedLabel = label;
          if (label === "Accessories") {
            resolvedLabel = t("common.accessories", "Aksesoris");
          } else if (label === "Cartoon") {
            resolvedLabel = t("common.carton", "Karton");
          }
          return (
            <Select
              key={name}
              label={resolvedLabel}
              name={name}
              defaultValue={initialData[defaultKey] || "OKE"}
            >
              <option value="OKE">OKE</option>
              <option value="NO">NO</option>
            </Select>
          );
        })}
      </div>
      <BtnSave fullWidth className="mt-4">
        {t("common.save", "Simpan")}
      </BtnSave>
    </form>
  );
}
