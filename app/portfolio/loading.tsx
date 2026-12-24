import { ListPageSkeleton } from "@/components/Skeleton";

// Streamed while the sponsor's grant portfolio loads (#50).
export default function Loading() {
  return <ListPageSkeleton label="Loading my grants" variant="grants" />;
}
