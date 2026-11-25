"use client";

import { useEffect } from "react";
import BtnSave from "@/components/btn/btnSave";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { useLanguage } from "@/hooks/useLanguage";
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
    {
      name: "sn",
      label: "Serial Number",
      placeholder:
        lang === "en" ? "Enter serial number" : "Masukkan serial number",
      type: "text",
      lenValid:
        validation?.sn?.length ??
        (initialData?.sn && initialData.sn !== "-"
          ? String(initialData.sn).length
          : undefined),
      defaultValue: initialData?.sn,
    },
    {
      name: "pcb_idu",
      label: "PCB INDOOR",
      placeholder: lang === "en" ? "Enter pcb idu" : "Masukkan pcb idu",
      type: "text",
      defaultValue: initialData?.pcb_idu,
      lenValid:
        validation?.pcb_idu?.length ??
        (initialData?.pcb_idu && initialData.pcb_idu !== "-"
          ? String(initialData.pcb_idu).length
          : undefined),
    },
    {
      name: "sn_motor",
      label: "MOTOR",
      placeholder: lang === "en" ? "Enter motor" : "Masukkan motor",
      type: "text",
      defaultValue: initialData?.sn_motor,
      lenValid:
        validation?.sn_motor?.length ??
        (initialData?.sn_motor && initialData.sn_motor !== "-"
          ? String(initialData.sn_motor).length
          : undefined),
    },
    {
      name: "pcb_odu",
      label: "PCB ODU / PORTABLE",
      placeholder: lang === "en" ? "Enter pcb odu" : "Masukkan pcb odu",
      type: "text",
      defaultValue: initialData?.pcb_odu,
      lenValid:
        validation?.pcb_odu?.length ??
        (initialData?.pcb_odu && initialData.pcb_odu !== "-"
          ? String(initialData.pcb_odu).length
          : undefined),
    },
    {
      name: "pcb_wm",
      label: "PCB WM",
      placeholder: lang === "en" ? "Enter pcb wm" : "Masukkan pcb wm",
      type: "text",
      defaultValue: initialData?.pcb_wm,
      lenValid:
        validation?.pcb_wm?.length ??
        (initialData?.pcb_wm && initialData.pcb_wm !== "-"
          ? String(initialData.pcb_wm).length
          : undefined),
    },
    {
      name: "frame_pcb",
      label: "FRAME PCB",
      placeholder: lang === "en" ? "Enter frame pcb" : "Masukkan frame pcb",
      type: "text",
      defaultValue: initialData?.frame_pcb,
      lenValid:
        validation?.frame_pcb?.length ??
        (initialData?.frame_pcb && initialData.frame_pcb !== "-"
          ? String(initialData.frame_pcb).length
          : undefined),
    },
    {
      name: "sn_carton",
      label: lang === "en" ? "SN Carton" : "SN Karton",
      placeholder: lang === "en" ? "Enter carton" : "Masukkan carton",
      type: "text",
      defaultValue: initialData?.sn_carton,
      lenValid:
        validation?.sn_carton?.length ??
        (initialData?.sn_carton && initialData.sn_carton !== "-"
          ? String(initialData.sn_carton).length
          : undefined),
    },
  ];

  const visibleCount = fields.filter((field) => Boolean(field.lenValid)).length;
  const gridColsClass = onCancel
    ? "grid-cols-1"
    : visibleCount === 1
      ? "grid-cols-1"
      : visibleCount === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  const firstVisibleField =
    fields.find((field) => Boolean(field.lenValid)) ?? fields[0];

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
            {weightCheck}
            {fields.map((field) => {
              const isFirst = field.name === firstVisibleField?.name;
              return (
                <div
                  key={field.name}
                  className={field.lenValid ? "" : "hidden"}
                >
                  <Input
                    ref={isFirst ? snRef : null}
                    label={field.label}
                    placeholder={field.placeholder}
                    type={field.type ?? "text"}
                    name={field.name}
                    defaultValue={field.defaultValue ?? ""}
                    minLength={field.lenValid ?? 0}
                    maxLength={field.lenValid ?? 0}
                    required={Boolean(field.lenValid)}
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
