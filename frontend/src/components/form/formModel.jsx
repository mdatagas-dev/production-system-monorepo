"use client";

import FormCard from "@/components/common/FormCard";
import Field from "@/components/common/Field";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import { useCategories, categoryNames, unitTypesFor } from "@/lib/categories";
import resolveImageUrl from "@/lib/resolveImageUrl";
import { useEffect, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";

const ACCEPTED_IMAGES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

export default function FormModel({ onSubmit, initialData = {} }) {
  const { lang = "id", t = (k, d) => d } =
    (typeof useLanguage === "function" ? useLanguage() : null) || {};
  const { categories, error: catError } = useCategories();
  const names = categoryNames(categories);
  const [product, setProduct] = useState(initialData.product ?? "");
  const [unitType, setUnitType] = useState(initialData.unit_type ?? "");
  const [useScale, setUseScale] = useState(initialData.use_scale ?? false);
  const [photoPreview, setPhotoPreview] = useState(() =>
    resolveImageUrl(initialData.linkimage || ""),
  );
  const [photoName, setPhotoName] = useState("");
  const unitOptions = unitTypesFor(categories, product);
  // Kategori menentukan unit_type yang sah, jadi form belum boleh disimpan
  // sebelum daftarnya siap.
  const notReady = Boolean(catError) || !categories;

  const fields = [
    {
      label: "Brand",
      name: "brand",
      placeholder: lang === "en" ? "Enter brand" : "Masukkan brand",
      type: "text",
    },
    {
      label: "Model",
      name: "model",
      placeholder: lang === "en" ? "Enter model" : "Masukkan model",
      type: "text",
      required: true,
    },
    {
      label: "PK",
      name: "pk",
      placeholder: lang === "en" ? "Enter pk" : "Masukkan pk",
      type: "number",
      step: "any",
    },
  ];

  // Preview foto: URL blob saat user memilih file baru, atau foto yang sudah
  // ada (hasil resolveImageUrl) saat dibatalkan/kosong.
  const handlePhoto = (event) => {
    const file = event.target.files?.[0];
    setPhotoName(file?.name ?? "");
    setPhotoPreview(
      file
        ? URL.createObjectURL(file)
        : resolveImageUrl(initialData.linkimage || ""),
    );
  };

  // Halaman edit memuat datanya async; form terisi begitu datanya tiba.
  useEffect(() => {
    setProduct(initialData.product ?? "");
    setUnitType(initialData.unit_type ?? "");
  }, [initialData.product, initialData.unit_type]);

  // Kategori berganti -> unit_type lama bisa jadi tidak sah, jadi direset
  const handleProduct = (e) => {
    setProduct(e.target.value);
    setUnitType("");
  };

  return (
    <FormCard onSubmit={onSubmit} saveDisabled={notReady}>
      {catError && <p className="mb-4 text-[12px] text-red-500">{catError}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          label="Product"
          name="product"
          value={product}
          onChange={handleProduct}
          required
          disabled={notReady}
        >
          <option value="" disabled>
            {lang === "en" ? "Select product" : "Pilih product"}
          </option>
          {names.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </Select>

        {unitOptions.length > 0 ? (
          <Select
            label="Unit type"
            name="unit_type"
            value={unitType}
            onChange={(e) => setUnitType(e.target.value)}
            required
          >
            <option value="" disabled>
              {lang === "en" ? "Select unit type" : "Pilih unit type"}
            </option>
            {unitOptions.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </Select>
        ) : (
          <>
            {/* Kategori tanpa pembagian unit (mis. Washing Machine) */}
            <Input
              label="Unit type"
              value={lang === "en" ? "(none)" : "(tidak ada)"}
              readOnly
              disabled
            />
            <input type="hidden" name="unit_type" value="" />
          </>
        )}

        {fields.map((field) => (
          <Input
            key={field.name}
            label={field.label}
            type={field.type}
            step={field.step}
            name={field.name}
            placeholder={field.placeholder}
            required={field.required}
            defaultValue={initialData[field.name] ?? ""}
          />
        ))}

        {/* Satu sel grid (baris tetap 3 input): input file bergaya input teks,
            pratinjau fotonya menempel di kanan. */}
        <Field
          id="model-photo"
          label={lang === "en" ? "Photo" : "Foto"}
          hint={
            lang === "en"
              ? "JPG, PNG, GIF, WebP — empty keeps the current photo"
              : "JPG, PNG, GIF, WebP — kosongkan untuk mempertahankan foto"
          }
        >
          {({ id, describedBy }) => (
            <div className="flex items-center gap-3">
              {/* Input file bawaan browser: tombolnya tidak bisa di-center dan
                  teks nama file ikut menempel di atas, jadi kontrolnya dibuat
                  sendiri — input asli `sr-only` (tetap ikut FormData & keyboard),
                  label membuka file picker, tampilan teks + pill di dalam kotak
                  yang digaya seperti input teks. */}
              <label
                htmlFor={id}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[12px] border border-outline bg-surface px-4 h-[48px] transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary focus-within:ring-inset"
              >
                <input
                  id={id}
                  type="file"
                  name="image"
                  accept={ACCEPTED_IMAGES.join(",")}
                  aria-describedby={describedBy}
                  onChange={handlePhoto}
                  className="sr-only"
                />
                <span
                  className={`min-w-0 flex-1 truncate text-[0.875rem] ${
                    photoName ? "text-on-surface" : "text-on-surface-variant"
                  }`}
                >
                  {photoName ||
                    (lang === "en" ? "No file selected" : "Belum ada file")}
                </span>
                <span className="shrink-0 rounded-full bg-secondary-container px-4 py-1.5 text-[0.75rem] font-medium text-on-secondary-container">
                  {lang === "en" ? "Browse..." : "Pilih file"}
                </span>
              </label>
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt={lang === "en" ? "Photo preview" : "Pratinjau foto"}
                  className="h-12 w-16 shrink-0 rounded-[8px] border border-outline object-cover"
                />
              )}
            </div>
          )}
        </Field>
        <div className="col-span-full space-y-3">
          <p className="text-sm text-gray-500">
            {lang === "en"
              ? "Fill in the following information to adjust scale settings."
              : "Isi informasi berikut untuk menyesuaikan pengaturan timbangan."}
          </p>
          <input type="hidden" name="use_scale" value={String(useScale)} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              [
                lang === "en" ? "Minimum weight (kg)" : "Minimum berat (kg)",
                "weight_min_kg",
                lang === "en"
                  ? "Enter minimum weight"
                  : "Masukkan minimum berat",
              ],
              [
                lang === "en" ? "Maximum weight (kg)" : "Maksimum berat (kg)",
                "weight_max_kg",
                lang === "en"
                  ? "Enter maximum weight"
                  : "Masukkan maksimum berat",
              ],
            ].map(([label, name, placeholder]) => (
              <Input
                key={name}
                label={label}
                type="number"
                name={name}
                placeholder={placeholder}
                min="0"
                max="15"
                step="0.0001"
                required={useScale}
                defaultValue={initialData[name] ?? ""}
              />
            ))}
            <label className="flex items-center gap-2 sm:col-span-2">
              <input
                type="checkbox"
                className="checkbox"
                checked={useScale}
                onChange={(event) => setUseScale(event.target.checked)}
              />
              {lang === "en"
                ? "Use scale before scanning SN"
                : "Gunakan timbangan sebelum scan SN"}
            </label>
          </div>
        </div>
      </div>
    </FormCard>
  );
}
