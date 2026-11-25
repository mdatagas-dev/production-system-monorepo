"use client";

import { PageContainer } from "@/components/layout/PageContainer";
import ChangelogView, { CurrentVersionBadge } from "@/components/changelog/ChangelogView";

export default function ChangelogPage() {
  return (
    <PageContainer title="Log Rilis" actions={<CurrentVersionBadge />}>
      <ChangelogView />
    </PageContainer>
  );
}
