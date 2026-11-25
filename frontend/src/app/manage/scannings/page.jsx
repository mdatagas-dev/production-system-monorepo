import { Suspense } from "react";
import RegistScanClient from "./RegistScanClient";
import { TablePageSkeleton } from "@/components/layout";

export default function RegistScanPage() {
  return (
    <Suspense fallback={<TablePageSkeleton title="Scanning" />}>
      <RegistScanClient />
    </Suspense>
  );
}

