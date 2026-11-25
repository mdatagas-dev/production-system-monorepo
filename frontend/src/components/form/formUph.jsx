"use client";

import fetchWithAuth from "@/lib/fetchWithAuth";
import apiBaseUrl from "@/lib/urlEndPoint";
import { useEffect, useState } from "react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { Check, X } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";

export default function FormUPH({ onSubmit, onCancel }) {
  const { lang, t } = useLanguage();
  const [models, setModels] = useState([]);
  const [lines, setLines] = useState([]);
  // "Loading ..." sebelumnya digantung pada lines.length: kalau master line
  // masih kosong (belum ada data, bukan gagal) form tidak pernah muncul.
  const [loaded, setLoaded] = useState(false);

  const handleData = async () => {
    const endPointModel = `${apiBaseUrl}/model?limit=9999`;
    const endPointLine = `${apiBaseUrl}/line`;

    try {
      const resultModel = await fetchWithAuth(endPointModel, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const resultLine = await fetchWithAuth(endPointLine);
      if (resultLine?.error || resultModel?.error) {
        console.error(resultLine?.error, resultModel?.error);
        return;
      }

      setModels(Array.isArray(resultModel?.data) ? resultModel.data : []);
      setLines(Array.isArray(resultLine?.data) ? resultLine.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      // selalu berhenti memuat, berhasil maupun gagal
      setLoaded(true);
    }
  };

  useEffect(() => {
    handleData();
  }, []);

  if (!loaded) {
    return (
      <div className="flex items-center justify-center py-8">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Select
        label="Model"
        name="model"
        defaultValue=""
        required
        searchable
        fieldClassName="w-full"
      >
        <option value="" disabled>
          {lang === "en" ? "Select Model" : "Pilih Model"}
        </option>
        {models?.length > 0 ? (
          models.map((item) => (
            <option key={item.id} value={item.id}>
              {[item.model, item.unit_type].filter(Boolean).join(" (")}
              {item.unit_type ? ")" : ""}
            </option>
          ))
        ) : (
          <option disabled={true}>
            {lang === "en" ? "No Data" : "Tidak ada Data"}
          </option>
        )}
      </Select>

      <Select
        label="Line"
        name="line"
        defaultValue=""
        required
        searchable
        fieldClassName="w-full"
      >
        <option value="" disabled>
          {lang === "en" ? "Select Line" : "Pilih Line"}
        </option>
        {lines?.length > 0 ? (
          lines.map((item) => (
            <option key={item.id} value={item.id}>
              {item.line}
            </option>
          ))
        ) : (
          <option disabled={true}>
            {lang === "en" ? "No Data" : "Tidak ada Data"}
          </option>
        )}
      </Select>

      <Input
        type="number"
        name="uph"
        label="UPH"
        placeholder={lang === "en" ? "Enter UPH" : "Masukkan uph"}
        min="1"
        step="1"
        required
        fieldClassName="w-full"
      />

      <div className="modal-action mt-2 flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" icon={X} onClick={onCancel}>
            {t("common.cancel", "Batal")}
          </Button>
        )}
        <Button type="submit" variant="primary" icon={Check}>
          {t("common.save", "Simpan")}
        </Button>
      </div>
    </form>
  );
}
