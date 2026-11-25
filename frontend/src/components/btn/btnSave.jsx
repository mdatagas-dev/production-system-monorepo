"use client";

import { Check } from "lucide-react";
import Button from "@/components/common/Button";
import { useLanguage } from "@/hooks/useLanguage";

export default function BtnSave({
  isLoading = false,
  disabled = false,
  fullWidth = false,
  children,
  ...props
}) {
  const { t } = useLanguage();
  const label =
    children && children !== "Save" ? children : t("common.save", "Simpan");

  return (
    <Button
      type="submit"
      variant="primary"
      icon={Check}
      isLoading={isLoading}
      disabled={disabled}
      fullWidth={fullWidth}
      {...props}
    >
      {label}
    </Button>
  );
}
