"use client";

import { ArrowLeft } from "lucide-react";
import Button from "@/components/common/Button";
import { useLanguage } from "@/hooks/useLanguage";

export default function BtnBack({ url, children }) {
  const { t } = useLanguage();
  const label =
    children && children !== "Back" ? children : t("common.back", "Kembali");

  return (
    <Button href={url} icon={ArrowLeft} variant="secondary">
      {label}
    </Button>
  );
}
