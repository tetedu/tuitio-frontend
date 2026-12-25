"use client";

// Sponsor dashboard: portfolio-level analytics (summary cards and mini-charts)
// above the searchable list of every grant the connected wallet funds.

import { useMemo, useState } from "react";
import { useWallet } from "./WalletProvider";
import { FreighterEmptyState } from "./FreighterEmptyState";
import { EmptyState } from "./EmptyState";
import { GrantCard, useRoleGrants } from "./RoleGrants";
import { SearchInput } from "./SearchInput";
import { FundingTimelineChart, FundsBreakdownChart } from "./PortfolioCharts";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { grantMatches } from "@/lib/search";
import { fallbackTokenMetadata, formatTokenTotals } from "@/lib/token";
import { formatDuration, shortAddress, TERM_STATUS_LABEL, formatAmount } from "@/lib/format";
import { computePortfolioAnalytics } from "@/lib/portfolio";
import { GrantListSkeleton } from "./Skeleton";
import { t } from "@/lib/i18n";
import Link from "next/link";

/**
 * Sponsor portfolio with totals, open claims, search, and dispute countdowns.
 *
 * @remarks Search is debounced by 300 ms; empty states are plain text.
 */
export function SponsorPortfolio() {
  const { address, connect, connecting } = useWallet();
  const { rows, error } = useRoleGrants("sponsor", address);
  const metadataByToken = useTokenMetadataMap((rows ?? []).map((r) => r.grant.token));
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);
  // Fixed for the life of the view: durations of active grants are measured
  // up to when the page was opened.
  const [nowSeconds] = useState(() => Math.floor(Date.now() / 1000));
  const analytics = useMemo(
    () => (rows ? computePortfolioAnalytics(rows, nowSeconds) : null),
    [rows, nowSeconds],
  );

  if (!address) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <p className="text-sm text-neutral-400">Connect your wallet to see the grants you fund.</p>
        <button
          onClick={connect}
          disabled={connecting}
          className="mt-3 rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          {connecting ? "Connecting…" : "Connect wallet"}
        </button>
      </div>
    );
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (rows === null || analytics === null) {
    return (
      <div role="status" aria-label="Loading your grants" aria-busy="true">
        <span className="sr-only">Loading your grants…</span>
        <GrantListSkeleton count={3} />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="💸"
        title="You haven't funded any grants yet"
        description="When you fund a student's tuition into escrow it shows up here, along with the dispute window on every attested term."
        actions={[
          { href: "/sponsor", label: "Fund your first grant" },
          { href: "/institutions", label: "Find an institution", variant: "secondary" },
        ]}
      />
    );
  }

  // A term the institution has claimed but that has not yet released is the
  // only thing a sponsor can still act on.
  const openClaims = rows.filter((r) => r.terms[r.grant.next_term]?.status === "attested").length;
  const fallback = fallbackTokenMetadata();
  const primaryMeta =
    (analytics.primaryToken && metadataByToken.get(analytics.primaryToken)) || fallback;

  const visibleRows = rows.filter((r) => grantMatches(r.grant, debouncedQuery));

  // Build CSV rows: one row per term with grant id, student, institution,
  // amount (token units), status, attested/released timestamps, tx hash.
  const csvRows = visibleRows.map((row) => {
    const grant = row.grant;
    const terms = row.terms;
    const token = metadataByToken.get(grant.token) ?? fallbackTokenMetadata();
    const decimals = token.decimals ?? 7;

    // Find the current term (next_term) and its status.
    const currentTerm = terms[grant.next_term];
    const status = currentTerm
      ? (TERM_STATUS_LABEL[currentTerm.status] ?? currentTerm.status)
      : "—";

    // Timestamps come from the current term: when the institution attested it
    // and when its dispute window closes (i.e. release becomes possible). The
    // read model does not carry a per-grant settlement tx hash.
    const attestedAt =
      currentTerm && currentTerm.attested_at > 0
        ? new Date(currentTerm.attested_at * 1000).toISOString()
        : "";
    const windowCloses =
      currentTerm && currentTerm.release_after > 0
        ? new Date(currentTerm.release_after * 1000).toISOString()
        : "";

    return [
      grant.grant_id,
      shortAddress(grant.beneficiary, 8),
      shortAddress(grant.institution, 8),
      formatAmount(grant.term_amount, decimals, token.symbol ?? "XLM"),
      status,
      attestedAt,
      windowCloses,
    ];
  });

  const downloadCsv = () => {
    if (csvRows.length === 0) return;
    // CSV with header row
    const header = [
      "Grant ID",
      "Student",
      "Institution",
      "Amount",
      "Status",
      "Attested (ISO-8601)",
      "Release window closes (ISO-8601)",
    ];
    const csvString = [header, ...csvRows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    // Trigger download
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `grant-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <section aria-labelledby="portfolio-summary" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="portfolio-summary" className="sr-only">
            Portfolio summary
          </h2>
          <Link
            href="/sponsor/calculator"
            className="ml-auto rounded-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700"
          >
            Escrow Calculator
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            label="Total funded"
            value={formatTokenTotals(analytics.funded, metadataByToken, fallback)}
            detail={`${analytics.grantsTotal} grant${analytics.grantsTotal === 1 ? "" : "s"}`}
          />
          <Stat
            label="Total released"
            value={formatTokenTotals(analytics.released, metadataByToken, fallback)}
            detail={`${analytics.termsReleased} of ${analytics.termsTotal} terms`}
          />
          <Stat
            label="Active grants"
            value={String(analytics.activeGrants)}
            detail={`${analytics.completedGrants} completed · ${analytics.cancelledGrants} cancelled`}
          />
          <Stat
            label="Avg. grant duration"
            value={
              analytics.averageDurationSeconds === null
                ? "—"
                : formatDuration(analytics.averageDurationSeconds)
            }
            detail="Funding to last settlement, or to today"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Stat
            label="Still in escrow"
            value={formatTokenTotals(analytics.escrowed, metadataByToken, fallback)}
          />
          <Stat
            label="Open claims"
            value={String(openClaims)}
            detail="Attested terms you can still dispute"
          />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <FundsBreakdownChart breakdown={analytics.primaryBreakdown} token={primaryMeta} />
          <FundingTimelineChart points={analytics.fundingTimeline} token={primaryMeta} />
        </div>
        {analytics.otherTokenGrants > 0 && (
          <p className="text-[11px] text-neutral-500">
            Charts show grants in {primaryMeta.symbol}; {analytics.otherTokenGrants} grant
            {analytics.otherTokenGrants === 1 ? "" : "s"} in other tokens are counted in the totals
            above only.
          </p>
        )}
      </section>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={t("portfolio.searchPlaceholder")}
        label={t("portfolio.searchLabel")}
      />

      <div className="space-y-3">
        {visibleRows.length === 0 ? (
          <p className="text-sm text-neutral-400">
            {t("portfolio.noMatch", { query: debouncedQuery.trim() })}
          </p>
        ) : (
          visibleRows.map((row) => (
            <GrantCard
              key={row.grant.grant_id}
              row={row}
              highlight={(term) => term.status === "attested" || term.status === "disputed"}
            />
          ))
        )}
      </div>

      {/* CSV download button */}
      {rows.length > 0 && (
        <button
          onClick={downloadCsv}
          className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          Download CSV
        </button>
      )}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3">
      <div className="font-mono text-sm">{value}</div>
      <div className="mt-1 text-xs text-neutral-400">{label}</div>
      {detail && <div className="mt-0.5 text-[11px] text-neutral-500">{detail}</div>}
    </div>
  );
}
