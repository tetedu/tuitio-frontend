"use client";

import { useState } from "react";
import { useWallet } from "./WalletProvider";
import { GrantCard, useRoleGrants } from "./RoleGrants";
import { SearchInput } from "./SearchInput";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { grantMatches } from "@/lib/search";
import { formatTokenTotals } from "@/lib/token";
import { shortAddress } from "@/lib/format";
import { TERM_STATUS_LABEL } from "@/lib/format";

export function SponsorPortfolio() {
  const { address, connect, connecting } = useWallet();
  const [csvVisible, setCsvVisible] = useState(false);
  const { rows, error } = useRoleGrants("sponsor", address);
  const metadataByToken = useTokenMetadataMap(
    (rows ?? []).map((r) => r.grant.token),
  );
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 300);

  if (!address) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <p className="text-sm text-neutral-400">
          Connect your wallet to see the grants you fund.
        </p>
        <button
          onClick={connect}
          disabled={connecting}
          className="mt-3 rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          {connecting ? "Connecting…" : "Connect Freighter"}
        </button>
      </div>
    );
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (rows === null) return <p className="text-sm text-neutral-400">Loading…</p>;

  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <p className="text-sm text-neutral-400">
          This wallet has not funded any grants yet.
        </p>
        <a
          href="/sponsor"
          className="mt-3 inline-block rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
        >
          Fund your first grant
        </a>
      </div>
    );
  }

  const committedItems = rows.map((r) => ({
    token: r.grant.token,
    amount: r.grant.term_amount * r.grant.terms_total,
  }));
  const escrowedItems = rows.map((r) => ({
    token: r.grant.token,
    amount: r.grant.locked_amount,
  }));
  // A term the institution has claimed but that has not yet released is the
  // only thing a sponsor can still act on.
  const openClaims = rows.filter(
    (r) => r.terms[r.grant.next_term]?.status === "attested",
  ).length;

  const visibleRows = rows.filter((r) => grantMatches(r.grant, debouncedQuery));

  // Build CSV rows: one row per term with grant id, student, institution,
  // amount (token units), status, attested/released timestamps, tx hash.
  const csvRows = visibleRows.map((row) => {
    const grant = row.grant;
    const terms = row.terms;
    const token = useTokenMetadata(grant.token);
    const formatAmount = (raw: number) =>
      `${raw / Math.pow(10, token.decimals ?? 7).toFixed(token.decimals ?? 7)} ${token.symbol ?? "XLM"}`;

    // Find the current term (next_term) and its status
    const currentTerm = terms[grant.next_term];
    const status = currentTerm
      ? TERM_STATUS_LABEL[currentTerm.status] ?? currentTerm.status
      : "—";

    // Attested and released timestamps (ISO-8601)
    const attestedAt = grant.attested_at
      ? new Date(grant.attested_at * 1000).toISOString()
      : "";
    const releasedAt = grant.released_at
      ? new Date(grant.released_at * 1000).toISOString()
      : "";

    // Tx hash - try to get from the grant if available, otherwise empty
    const txHash = grant.tx_hash || "";

    return [
      grant.grant_id,
      shortAddress(grant.beneficiary, 8),
      shortAddress(grant.institution, 8),
      formatAmount(grant.term_amount),
      status,
      attestedAt,
      releasedAt,
      txHash,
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
      "Released (ISO-8601)",
      "Tx Hash",
    ];
    // @ts-expect-error - ts doesn't know CSV string
    const csvString = [header, ...csvRows].map((row) =>
      row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
    ).join("\n");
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Grants" value={String(rows.length)} />
        <Stat
          label="Total committed"
          value={formatTokenTotals(committedItems, metadataByToken)}
        />
        <Stat
          label="Still in escrow"
          value={formatTokenTotals(escrowedItems, metadataByToken)}
        />
        <Stat label="Open claims" value={String(openClaims)} />
      </div>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search grants by id, status, token, or address…"
        label="Search your grants"
      />

      <div className="space-y-3">
        {visibleRows.length === 0 ? (
          <p className="text-sm text-neutral-400">
            No grants match &ldquo;{debouncedQuery.trim()}&rdquo;.
          </p>
        ) : (
          visibleRows.map((row) => (
            <GrantCard
              key={row.grant.grant_id}
              row={row}
              highlight={(t) => t.status === "attested" || t.status === "disputed"}
            />
          ))
        )}
      </div>

      {/* CSV download button */}
      {rows.length > 0 && (
        <button
          onClick={downloadCsv}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500"
        >
          Download CSV
        </button>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3">
      <div className="font-mono text-sm">{value}</div>
      <div className="mt-1 text-xs text-neutral-400">{label}</div>
    </div>
  );
}
