"use client";

import { useEffect } from "react";
import BtnSave from "@/components/btn/btnSave";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { useLanguage } from "@/hooks/useLanguage";
import { scanSample } from "@/lib/scanTemplate.mjs";
import { X } from "lucide-react";

export default function FormRecordScanPage({
  snRef,
  validation,
  onSubmit,
  onInvalid,
  initialData = {},
  loading,
  weightRequired = false,
  weightCheck,
  className = "flex flex-col w-full",
  onCancel,
}) {
  const { lang = "id", t = (k, d) => d } =
    (typeof useLanguage === "function" ? useLanguage() : null) || {};
  const fields = [
    ["sn", "Serial Number", "serial number"],
    ["pcb_idu", "PCB IDU", "PCB IDU"],
    ["sn_motor", "MOTOR", "motor"],
    ["pcb_odu", "PCB ODU / PORTABLE", "PCB ODU"],
    ["pcb_wm", "PCB WM", "PCB WM"],
    ["frame_pcb", "FRAME PCB", "frame PCB"],
    ["sn_carton", lang === "en" ? "SN Carton" : "SN Karton", lang === "en" ? "carton" : "karton"],
    ["sn_accessories", lang === "en" ? "Accessory SN" : "SN Aksesoris", lang === "en" ? "accessory" : "aksesoris"],
  ].map(([name, label, hint]) => ({
    name,
    label,
    placeholder: lang === "en" ? `Enter ${hint}` : `Masukkan ${hint}`,
    defaultValue: initialData?.[name],
    lenValid: scanSample((validation ?? initialData)?.[name]).length,
  })).filter((field) => field.lenValid > 0);

  const visibleCount = fields.length;
  const gridColsClass = onCancel
    ? "grid-cols-1"
    : visibleCount === 1
      ? "grid-cols-1"
      : visibleCount === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  const firstVisibleField = fields[0];

  useEffect(() => {
    snRef?.current?.focus();
  }, [snRef, firstVisibleField?.name]);

  return (
    <div className={className}>
      <form
        className="w-full space-y-4"
        id={onCancel ? "form-scan-edit" : "form-scan"}
        onSubmit={onSubmit}
        onInvalid={onInvalid}
      >
        <input type="hidden" value={validation?.id ?? ""} name="id_regist" />
        <fieldset disabled={loading} className="space-y-4">
          <div
            className={`grid ${gridColsClass} gap-4 ${
              onCancel ? "" : "rounded-[28px] bg-surface-container-low p-6"
            }`}
          >
            {visibleCount ? weightCheck : (
              <p role="alert" className="col-span-full text-ink-soft">
                {lang === "en"
                  ? "Add at least one barcode sample to this registration before scanning."
                  : "Isi minimal satu contoh barcode di registrasi sebelum scan."}
              </p>
            )}
            {fields.map((field) => {
              const isFirst = field.name === firstVisibleField?.name;
              return (
                <div key={field.name}>
                  <Input
                    ref={isFirst ? snRef : null}
                    label={field.label}
                    placeholder={field.placeholder}
                    type="text"
                    name={field.name}
                    defaultValue={field.defaultValue ?? ""}
                    minLength={field.lenValid}
                    maxLength={field.lenValid}
                    required
                    autoFocus={isFirst}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            {onCancel && (
              <Button
                type="button"
                variant="secondary"
                icon={X}
                onClick={onCancel}
              >
                {t("common.cancel", "Batal")}
              </Button>
            )}
            <BtnSave
              disabled={!visibleCount}
              isLoading={loading}
              onFocus={() => {
                if (!weightRequired && !onCancel)
                  document.getElementById("form-scan")?.requestSubmit();
              }}
            />
          </div>
        </fieldset>
      </form>
    </div>
  );
}
