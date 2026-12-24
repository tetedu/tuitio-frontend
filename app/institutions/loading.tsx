import { ListPageSkeleton } from "@/components/Skeleton";

// Streamed while the institutions list loads (#50).
export default function Loading() {
  return <ListPageSkeleton label="Loading institutions" />;
}
