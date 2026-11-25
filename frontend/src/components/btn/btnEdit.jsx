"use client";

import { Pencil } from "lucide-react";
import Button from "@/components/common/Button";
import { useLanguage } from "@/hooks/useLanguage";

// `iconOnly` by default: inside DataTable the action column is icon-only with a
// tooltip. Pass iconOnly={false} to show the label (e.g. on detail pages).
export default function BtnEdit({
  url,
  onClick,
  size = "sm",
  iconOnly = true,
  children,
}) {
  const { t } = useLanguage();
  const label =
    children && children !== "Edit" ? children : t("common.edit", "Ubah");

  return (
    <Button
      href={url}
      onClick={onClick}
      icon={Pencil}
      variant="secondary"
      size={size}
      iconOnly={iconOnly}
    >
      {label}
    </Button>
  );
}
