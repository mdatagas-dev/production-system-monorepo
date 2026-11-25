"use client";

import { Plus } from "lucide-react";
import Button from "@/components/common/Button";
import { useLanguage } from "@/hooks/useLanguage";

export default function BtnCreate({ url, onClick, children }) {
  const { t } = useLanguage();
  const label =
    children && children !== "Create" ? children : t("common.create", "Tambah");

  return (
    <Button href={url} onClick={onClick} icon={Plus} variant="primary">
      {label}
    </Button>
  );
}
