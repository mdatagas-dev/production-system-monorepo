"use client";

import { Eye } from "lucide-react";
import Button from "@/components/common/Button";
import { useLanguage } from "@/hooks/useLanguage";

export default function BtnDetail({
  url,
  onClick,
  size = "sm",
  iconOnly = true,
  children,
}) {
  const { t } = useLanguage();
  const label =
    children && children !== "Detail" ? children : t("common.detail", "Detail");

  return (
    <Button
      href={url}
      onClick={onClick}
      icon={Eye}
      variant="secondary"
      size={size}
      iconOnly={iconOnly}
    >
      {label}
    </Button>
  );
}
