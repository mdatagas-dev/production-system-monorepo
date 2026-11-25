import { PageContainer } from "./PageContainer";

export function TablePageSkeleton({ title = "" }) {
  return (
    <PageContainer
      title={title}
      actions={<div className="skeleton h-10 w-28 rounded-full" />}
    >
      <div className="flex w-full flex-col gap-4">
        <div className="rounded-[28px] bg-surface-container-low p-6">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="skeleton h-10 w-64 rounded-full" />
              <div className="flex items-center gap-2">
                <div className="skeleton h-10 w-24 rounded-full" />
                <div className="skeleton h-10 w-28 rounded-full" />
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <div className="skeleton h-10 w-full rounded-xl" />
              <div className="skeleton h-12 w-full rounded-xl" />
              <div className="skeleton h-12 w-full rounded-xl" />
              <div className="skeleton h-12 w-full rounded-xl" />
              <div className="skeleton h-12 w-full rounded-xl" />
              <div className="skeleton h-12 w-full rounded-xl" />
            </div>
            <div className="flex items-center justify-between pt-4">
              <div className="skeleton h-6 w-36 rounded-full" />
              <div className="skeleton h-9 w-44 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
