import { useState } from "react";
import { api } from "@/lib/api";
import { DueTerm } from "@/lib/api";
import { formatTimestamp, shortAddress } from "@/lib/format";
import { formatTokenAmount, getTokenMetadata } from "@/lib/token";
import { SettlementQueue } from "@/components/SettlementQueue";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function SettlePage() {
  // Fetch the settlement queue from the backend.
  // The backend evaluates eligibility (active grant, current term attested,
  // dispute window elapsed, institution still verified) against the indexed
  // read model, so this is a single request rather than fetching every grant
  // and its terms individually.
  const due = await api.dueGrants().catch(() => []);

  // Pagination state.
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const pagedDue = due.slice((page - 1) * pageSize, page * pageSize);

  // Filter: optionally filter by grant status shown in the grant link.
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">Ready to settle</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          These terms have been attested and their dispute windows have closed,
          so the escrowed funds are owed to the institution. Anyone can release
          them — settling is permissionless.
        </p>
      </section>

      <section className="space-y-4">
        {/* Pagination controls */}
        {due.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-2 items-center">
            <span className="text-sm text-neutral-500">
              Showing{" "}
              {pagedDue.length} of {due.length} {"terms due"}.
            </span>

            {page > 1 && (
              <button
                onClick={() => setPage(page - 1)}
                className="rounded-md bg-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-700 disabled:opacity-40"
              >
                Previous
              </button>
            )}

            {due.length > pageSize && (
              <button
                onClick={() => setPage(page + 1)}
                className="rounded-md bg-neutral-800 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-neutral-700 disabled:opacity-40"
              >
                Next
              </button>
            )}
          </div>
        )}

        {/* Status filter */}
        {due.length > 0 && (
          <div className="mt-4">
            <label className="text-sm text-neutral-500">
              Filter by grant status:
              <select
                value={statusFilter ?? "all"}
                onChange={(e) => setStatusFilter(e.target.value === "all" ? null : e.target.value)}
                className="mt-1 rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm focus:border-neutral-500 focus:outline-none"
              >
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="cancelled">Cancelled</option>
                <option value="disputed">Disputed</option>
                <option value="refunded">Refunded</option>
              </select>
            </label>
          </div>
        )}
      </section>

      <SettlementQueue due={pagedDue} />

      {due.length === 0 ? (
        <p className="text-sm text-neutral-500">
          No terms are due right now. Attested terms appear here once their
          dispute window closes.
        </p>
      ) : null}
    </div>
  );
}