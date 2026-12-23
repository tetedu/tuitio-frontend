import type { Grant } from "@/lib/api";
import { getTokenMetadata } from "@/lib/token";
import { GrantRowView } from "./GrantRowView";

export async function GrantRow({ grant }: { grant: Grant }) {
  const token = await getTokenMetadata(grant.token);
  return <GrantRowView grant={grant} token={token} />;
}
