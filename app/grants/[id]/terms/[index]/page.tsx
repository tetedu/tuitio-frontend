import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { api, ApiError } from "@/lib/api";
import { formatTimestamp, GRANT_STATUS_LABEL, shortAddress, TERM_STATUS_LABEL, TERM_STATUS_STYLE } from "@/lib/format";
import { getTokenMetadata } from "@/lib/token";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { CopyButton } from "@/components/CopyButton";
import { TokenAmount } from "@/components/TokenAmount";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; index: string }> };

function parseParams(id: string, index: string) {
  const grantId = Number(id);
  const termIndex = Number(index);
  if (
    !Number.isInteger(grantId) ||
    grantId < 0 ||
    !Number.isInteger(termIndex) ||
    termIndex < 0
  ) {
    return null;
  }
  return { grantId, termIndex };
}

async function loadGrant(grantId: number) {
  return api.grant(grantId).catch((err: unknown) => {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, index } = await params;
  const parsed = parseParams(id, index);
  if (!parsed) return { title: "Term not found — Tuitio" };
  const grant = await loadGrant(parsed.grantId).catch(() => null);
  if (!grant) return { title: "Term not found — Tuitio" };
  return {
    title: `Term ${parsed.termIndex} · Grant #${grant.grant_id} — Tuitio`,
    description: `Term ${parsed.termIndex} of grant #${grant.grant_id} (${GRANT_STATUS_LABEL[grant.status] ?? grant.status}).`,
  };
}

export default async function TermDetail({ params }: Props) {
  const { id, index } = await params;
  const parsed = parseParams(id, index);
  if (!parsed) notFound();
  const { grantId, termIndex } = parsed;

  const grant = await loadGrant(grantId);
  if (!grant) notFound();

  const [terms, institution, token] = await Promise.all([
    api.terms(grantId).catch((err: unknown) => {
      if (err instanceof ApiError && err.status === 404) return [];
      throw err;
    }),
    api.institution(grant.institution).catch(() => null),
    getTokenMetadata(grant.token),
  ]);
  const term = terms.find((t) => t.term_index === termIndex);
  if (!term) notFound();

  const institutionLabel = institution
    ? institution.name
    : shortAddress(grant.institution, 8);

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/" },
          { label: "Grants", href: "/#grants" },
          { label: `Grant #${grant.grant_id}`, href: `/grants/${grant.grant_id}` },
          { label: `Term ${term.term_index}` },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Term {term.term_index} · Grant #{grant.grant_id}
        </h1>
        <span
          className={`rounded-full px-3 py-1 text-xs ${TERM_STATUS_STYLE[term.status] ?? "bg-neutral-800 text-neutral-300"}`}
        >
          {TERM_STATUS_LABEL[term.status] ?? term.status}
        </span>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="font-mono text-lg">
            <TokenAmount amount={grant.term_amount} metadata={token} />
          </div>
          <div className="mt-1 text-xs text-neutral-400">Term amount</div>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="font-mono text-lg">{formatTimestamp(term.attested_at)}</div>
          <div className="mt-1 text-xs text-neutral-400">Attested</div>
        </div>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="font-mono text-lg">{formatTimestamp(term.release_after)}</div>
          <div className="mt-1 text-xs text-neutral-400">Dispute window closes</div>
        </div>
      </section>

      <section className="grid gap-2 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-400">Grant</span>
          <Link href={`/grants/${grant.grant_id}`} className="font-medium hover:underline">
            Grant #{grant.grant_id}
          </Link>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-400">Institution</span>
          <span className="inline-flex items-center gap-1">
            {institution ? (
              <Link
                href={`/institutions/${institution.address}`}
                className="hover:underline"
              >
                {institutionLabel} ({institution.country})
              </Link>
            ) : (
              institutionLabel
            )}
            <CopyButton value={grant.institution} label="Copy institution address" />
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-400">Grant status</span>
          <span>{GRANT_STATUS_LABEL[grant.status] ?? grant.status}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-400">Progress</span>
          <span className="font-mono">
            {grant.next_term}/{grant.terms_total} terms settled
          </span>
        </div>
      </section>
    </div>
  );
}
