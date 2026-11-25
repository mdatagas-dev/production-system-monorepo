import { Suspense } from "react";
import BomlistClient from "./BomlistClient";
import { TablePageSkeleton } from "@/components/layout";

export default function BomlistPage() {
  return (
    <Suspense fallback={<TablePageSkeleton title="Bomlist" />}>
      <BomlistClient />
    </Suspense>
  );
}

