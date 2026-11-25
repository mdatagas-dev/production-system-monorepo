import { Suspense } from "react";
import ModelClient from "./ModelClient";
import { TablePageSkeleton } from "@/components/layout";

export default function ModelPage() {
  return (
    <Suspense fallback={<TablePageSkeleton title="Model" />}>
      <ModelClient />
    </Suspense>
  );
}

