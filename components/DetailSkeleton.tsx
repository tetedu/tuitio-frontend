import {
  GrantListSkeleton,
  PageHeaderSkeleton,
  Skeleton,
  StatCardsSkeleton,
} from "./Skeleton";

/** Placeholder shown while a detail view fetches its server data (#50). */
export function DetailPageSkeleton({ label = "Loading details" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-8">
      <span className="sr-only">{label}…</span>
      <Skeleton className="h-4 w-56" />
      <PageHeaderSkeleton />
      <StatCardsSkeleton count={3} />
      <div className="space-y-2 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>
      <GrantListSkeleton count={2} />
    </div>
  );
}
