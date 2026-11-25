"use client";
import { Check, X } from "lucide-react";
import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import DatePicker from "@/components/common/DatePicker";
import { useLanguage } from "@/hooks/useLanguage";

export default function FormPin({ onSubmit, onCancel }) {
  const { lang, t } = useLanguage();
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-ink-soft">
          PIN
        </label>
        <Input
          type="text"
          inputMode="numeric"
          pattern="[0-9]{1,5}"
          onInput={(event) => {
            event.currentTarget.value = event.currentTarget.value.replace(/[^0-9]/g, "").slice(0, 5);
          }}
          name="pin"
          aria-label="Pin"
          placeholder={
            lang === "en"
              ? "Enter PIN (max 5 digits)"
              : "Masukkan pin (maks. 5 digit)"
          }
          maxLength={5}
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-ink-soft">
          {t("common.date", "Tanggal")}
        </label>
        <DatePicker
          name="date"
          aria-label={t("common.date", "Tanggal")}
          required
        />
      </div>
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
