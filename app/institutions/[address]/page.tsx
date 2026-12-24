import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { api, ApiError } from "@/lib/api";
import { formatTimestamp, shortAddress } from "@/lib/format";
import { buildInstitutionMetadata } from "@/lib/metadata";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CopyButton } from "@/components/CopyButton";
import { GrantRow } from "@/components/GrantRow";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ address: string }> };

const STATUS_STYLE: Record<string, string> = {
  verified: "bg-emerald-500/15 text-emerald-300",
  pending: "bg-amber-500/15 text-amber-300",
  suspended: "bg-red-500/15 text-red-300",
};

async function loadInstitution(address: string) {
  return api.institution(address).catch((err: unknown) => {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const institution = await loadInstitution(address).catch(() => null);
  if (!institution) return { title: "Institution not found — Tuitio" };
  return buildInstitutionMetadata(institution);
}

export default async function InstitutionProfile({ params }: Props) {
  const { address } = await params;
  const institution = await loadInstitution(address);
  if (!institution) notFound();

  const grants = await api.grants({ institution: address }).catch(() => []);

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/" },
          { label: "Institutions", href: "/institutions" },
          { label: institution.name },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{institution.name}</h1>
          <p className="mt-1 text-sm text-neutral-400">
            {institution.country} · registered {formatTimestamp(institution.registered_at)}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs ${STATUS_STYLE[institution.status] ?? "bg-neutral-800 text-neutral-300"}`}
        >
          {institution.status}
        </span>
      </div>

      <section className="grid gap-2 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-neutral-400">Address</span>
          <span className="inline-flex items-center gap-1 font-mono">
            {shortAddress(institution.address, 8)}
            <CopyButton value={institution.address} label="Copy institution address" />
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-neutral-400">Payout</span>
          <span className="inline-flex items-center gap-1 font-mono">
            {shortAddress(institution.payout, 8)}
            <CopyButton value={institution.payout} label="Copy payout address" />
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-neutral-400">Country</span>
          <span className="font-mono">{institution.country}</span>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Grants naming this institution</h2>
        {grants.length === 0 ? (
          <p className="text-sm text-neutral-400">
            No sponsor has funded a grant for this institution yet.
          </p>
        ) : (
          <div className="space-y-3">
            {grants.map((grant) => (
              <GrantRow key={grant.grant_id} grant={grant} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
