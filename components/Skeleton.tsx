// Loading placeholders for server-streamed dashboard and list pages (#50).
// Marked aria-hidden so assistive tech announces the surrounding status label
// once instead of reading every shimmer block.

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-neutral-800/80 ${className ?? ""}`}
    />
  );
}

export function PageHeaderSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-4 w-full max-w-2xl" />
      <Skeleton className="h-4 w-3/4 max-w-xl" />
    </div>
  );
}

export function StatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
        >
          <Skeleton className="h-7 w-14" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function GrantCardSkeleton() {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-16 rounded-full" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function GrantListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <GrantCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function InstitutionCardSkeleton() {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-16 rounded-full" />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function InstitutionListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <InstitutionCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading dashboard"
      aria-busy="true"
      className="space-y-10"
    >
      <span className="sr-only">Loading dashboard…</span>
      <section>
        <div className="space-y-3">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-full max-w-2xl" />
          <Skeleton className="h-4 w-4/5 max-w-xl" />
        </div>
      </section>
      <StatCardsSkeleton />
      <section className="space-y-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-16 w-full" />
      </section>
      <section className="space-y-3">
        <Skeleton className="h-6 w-24" />
        <GrantListSkeleton />
      </section>
      <section className="space-y-3">
        <Skeleton className="h-6 w-36" />
        <div className="space-y-2 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      </section>
    </div>
  );
}

export function ListPageSkeleton({
  label,
  variant = "institutions",
}: {
  label: string;
  variant?: "institutions" | "grants";
}) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-6">
      <span className="sr-only">{label}…</span>
      <PageHeaderSkeleton />
      <Skeleton className="h-10 w-full" />
      {variant === "grants" ? (
        <GrantListSkeleton count={4} />
      ) : (
        <InstitutionListSkeleton count={4} />
      )}
    </div>
  );
}
