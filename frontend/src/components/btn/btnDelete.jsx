"use client";

import { Trash2 } from "lucide-react";
import Button from "@/components/common/Button";
import { useLanguage } from "@/hooks/useLanguage";

export default function BtnDelete({
  onClick,
  size = "sm",
  iconOnly = true,
  isLoading = false,
  disabled = false,
  children,
}) {
  const { t } = useLanguage();
  const label =
    children && children !== "Delete" ? children : t("common.delete", "Hapus");

  return (
    <Button
      variant="danger"
      size={size}
      icon={Trash2}
      iconOnly={iconOnly}
      onClick={onClick}
      isLoading={isLoading}
      disabled={disabled}
    >
      {label}
    </Button>
  );
}
