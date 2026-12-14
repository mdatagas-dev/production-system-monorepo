import { Suspense } from "react";
import { TablePageSkeleton } from "@/components/layout";
import DataScanClient from "./DataScanClient";

export default function DataScanPage() {
  return <Suspense fallback={<TablePageSkeleton title="Data Scan" />}><DataScanClient /></Suspense>;
}
