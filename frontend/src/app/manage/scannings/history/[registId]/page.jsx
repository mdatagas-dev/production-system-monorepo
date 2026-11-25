import { Suspense } from "react";
import HistoryScanClient from "../HistoryClient";
import { TablePageSkeleton } from "@/components/layout";

export default function HistoryScanPage() {
  return (
    <Suspense fallback={<TablePageSkeleton title="Riwayat Scanning" />}>
      <HistoryScanClient />
    </Suspense>
  );
}

