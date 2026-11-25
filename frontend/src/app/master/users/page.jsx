import { Suspense } from "react";
import DashboardUserClient from "./dashboardClient";
import { TablePageSkeleton } from "@/components/layout";

export default function dashboardUserPage() {
  return (
    <Suspense fallback={<TablePageSkeleton title="User" />}>
      <DashboardUserClient />
    </Suspense>
  );
}

