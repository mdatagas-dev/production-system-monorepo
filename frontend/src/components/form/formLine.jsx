"use client";

import Button from "@/components/common/Button";
import Input from "@/components/common/Input";
import { Check, X } from "lucide-react";
import { useLanguage } from "@/hooks/useLanguage";

export default function FormLine({ onSubmit, onCancel }) {
  const { lang, t } = useLanguage();
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Input
        type="text"
        name="line"
        label="Line"
        aria-label="Line"
        placeholder={lang === "en" ? "Enter line" : "Masukkan line"}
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
