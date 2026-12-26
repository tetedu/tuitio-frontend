import { useParams } from "next/navigation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { useState, useEffect, useMemo } from "react";
import { api, type Term } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { Grant, Institution } from "@/lib/api";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { t } from "@/lib/i18n";
import { TokenAmount } from "@/components/TokenAmount";
import { fallbackTokenMetadata } from "@/lib/token";

("use client");

export const dynamic = "force-dynamic";

export default function AmendmentPage() {
  const { grantId } = useParams<{ grantId: string }>();

  const [grant, setGrant] = useState<Grant | null>(null);
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [terms, setTerms] = useState<Term[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTermStatus, setCurrentTermStatus] = useState<string>("unknown");
  const termStatusKey = useMemo(() => {
    if (currentTermStatus === "pending") return "grant.pending";
    if (currentTermStatus === "attested") return "grant.attested";
    return `grant.${currentTermStatus}`;
  }, [currentTermStatus]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const id = Number(grantId);
      if (!Number.isInteger(id) || id < 0) return;
      const g = await api.grant(id).catch(() => null);
      if (!cancelled) setGrant(g);
      if (g && g.status === "active") {
        const inst = await api.institution(g.institution).catch(() => null);
        if (!cancelled) setInstitution(inst);
        const t = await api.terms(id).catch(() => []);
        if (!cancelled) setTerms(t);
        const current = t.find((t) => t.term_index === g.next_term);
        if (!cancelled) {
          setCurrentTermStatus(current ? current.status : "unknown");
        }
      }
      if (!cancelled) setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [grantId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-neutral-400">Loading amendment page…</span>
      </div>
    );
  }

  if (!grant) notFound();

  // Fetch token metadata for the grant
  const metadataByToken = new Map();
  if (grant) {
    const tokenMet = fallbackTokenMetadata();
    metadataByToken.set(grant.token, tokenMet);
  }

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/" },
          { label: "Grants", href: "/#grants" },
          { label: `Grant #${grant.grant_id}` },
          { label: "Request Amendment" },
        ]}
      />

      <h1 className="text-2xl font-semibold tracking-tight">
        {t("amendment.title", { grant: grant.grant_id })}
      </h1>

      <p className="text-neutral-400">
        {t("amendment.subtitle", {
          grant: grant.grant_id,
          student: grant.beneficiary,
          institution: institution?.name ?? "institution",
        })}
      </p>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
        <h2 className="text-lg font-medium mb-4">{t("amendment.currentState")}</h2>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <span className="font-medium text-neutral-400">{t("common.sponsor")}</span>
            <span className="font-mono text-neutral-200">{grant.sponsor.substring(0, 8)}…</span>
          </div>
          <div>
            <span className="font-medium text-neutral-400">{t("common.student")}</span>
            <span className="font-mono text-neutral-200">{grant.beneficiary}</span>
          </div>
          <div>
            <span className="font-medium text-neutral-400">{t("common.institution")}</span>
            <span className="font-mono text-neutral-200">
              {institution ? (
                <Link href={`/institutions/${institution.address}`} className="hover:underline">
                  {institution.name}
                </Link>
              ) : (
                grant.institution
              )}
            </span>
          </div>
          <div>
            <span className="font-medium text-neutral-400">{t("detail.token")}</span>
            <span className="font-mono text-neutral-200">{grant.token}</span>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-neutral-400">
          <div>
            <dt>{t("detail.created")}</dt>
            <dd>{formatTimestamp(grant.created_at)}</dd>
          </div>
          <div>
            <dt>{t("grant.termsTotal")}</dt>
            <dd>{grant.terms_total} terms</dd>
          </div>
          <div>
            <dt>{t("grant.currentTerm")}</dt>
            <dd>
              {currentTermStatus === "pending"
                ? t("grant.pending")
                : currentTermStatus === "attested"
                  ? t("grant.attested")
                  : termStatusKey}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
        <h2 className="text-lg font-medium mb-4">{t("amendment.requestAmendment")}</h2>

        <p className="text-sm text-neutral-400 mb-4">{t("amendment.description")}</p>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            // TODO: submit amendment request to backend/contract
            const formData = new FormData(e.target as HTMLFormElement);
            const newDeadline = formData.get("newDeadline") as string;
            const newTermAmount = formData.get("newTermAmount") as string;
            // Submit amendment request
            // api.submitAmendment({ grantId, newDeadline, newTermAmount })
            alert("Amendment request submitted (placeholder)");
          }}
        >
          {/* Current grant terms summary */}
          <div>
            <h3 className="font-medium text-sm mb-3">{t("amendment.currentTerms")}</h3>
            <dl className="grid grid-cols-2 gap-2 text-xs text-neutral-400">
              <div>
                <dt>{t("grant.perTermAmount")}</dt>
                <dd>
                  <TokenAmount amount={grant.term_amount} metadata={fallbackTokenMetadata()} />
                </dd>
              </div>
              <div>
                <dt>{t("grant.termCount")}</dt>
                <dd>{grant.terms_total} terms</dd>
              </div>
            </dl>
          </div>

          {/* Editable fields for amendment */}
          <div>
            <h3 className="font-medium text-sm mb-3">{t("amendment.extendDeadline")}</h3>
            <div className="flex items-center gap-3">
              <label htmlFor="amendment-deadline" className="text-sm text-neutral-300">
                {t("amendment.newDeadlineLabel")}
              </label>
              <input
                id="amendment-deadline"
                type="number"
                name="newDeadline"
                min={1}
                step={1}
                value=""
                className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                aria-describedby="deadline-help"
                placeholder={t("amendment.newDeadlinePlaceholder")}
                required
              />
              <p id="deadline-help" className="text-xs text-neutral-500">
                {t("amendment.newDeadlineHelp", { current: formatTimestamp(grant.created_at) })}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-medium text-sm mb-3">{t("amendment.adjustTermAmount")}</h3>
            <div className="flex items-center gap-3">
              <label htmlFor="amendment-amount" className="text-sm text-neutral-300">
                {t("amendment.newTermAmountLabel")}
              </label>
              <input
                id="amendment-amount"
                type="number"
                name="newTermAmount"
                min={1}
                step={1}
                value=""
                className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                aria-describedby="amount-help"
                placeholder={t("amendment.newTermAmountPlaceholder")}
                required
              />
              <p id="amount-help" className="text-xs text-neutral-500">
                {t("amendment.newTermAmountHelp")}
              </p>
            </div>
          </div>

          <button
            type="submit"
            className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 transition"
            disabled
          >
            {t("amendment.submitAmendment")}
          </button>
          <Link
            href={`/grants/${grant.grant_id}`}
            className="rounded-md border border-neutral-700 px-4 py-2 text-sm text-neutral-400 hover:bg-neutral-800 transition"
          >
            {t("amendment.cancel")}
          </Link>
        </form>
      </section>
    </div>
  );
}
