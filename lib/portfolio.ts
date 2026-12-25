// Pure portfolio analytics for a sponsor's grants. Amounts stay per token
// (smallest units) so multi-asset portfolios never mix precisions; the charts
// focus on the "primary" token — the one most grants are funded in.

import type { Grant, Term } from "./api";

export interface GrantWithTerms {
  grant: Grant;
  terms: Term[];
}

export interface TokenAmountItem {
  token: string;
  // Smallest-unit amount as a decimal string (backend JSON string mode), ready
  // for formatTokenTotals which keeps bigint precision.
  amount: string;
}

export interface FundingPoint {
  /// Unix seconds the grant was created.
  at: number;
  /// Running total funded in the primary token up to and including `at`.
  cumulative: number;
  grantId: number;
}

export interface PortfolioAnalytics {
  grantsTotal: number;
  activeGrants: number;
  completedGrants: number;
  cancelledGrants: number;
  /// Full commitments (term amount × terms), per grant.
  funded: TokenAmountItem[];
  /// Terms already paid out to institutions.
  released: TokenAmountItem[];
  /// Still locked in escrow.
  escrowed: TokenAmountItem[];
  /// Returned to the sponsor (refunded terms, cancelled remainders).
  refunded: TokenAmountItem[];
  termsTotal: number;
  termsReleased: number;
  /// Mean grant duration in seconds, or null with nothing to measure.
  averageDurationSeconds: number | null;
  /// Token most grants are denominated in; the charts are drawn in it.
  primaryToken: string | null;
  /// Number of grants in other tokens, left out of the charts.
  otherTokenGrants: number;
  /// Primary-token breakdown of the full commitment.
  primaryBreakdown: { released: number; escrowed: number; refunded: number; funded: number };
  /// Cumulative primary-token funding over time, oldest first.
  fundingTimeline: FundingPoint[];
}

function committed(grant: Grant): number {
  return Number(grant.term_amount) * grant.terms_total;
}

function releasedAmount({ grant, terms }: GrantWithTerms): number {
  return terms.filter((t) => t.status === "released").length * Number(grant.term_amount);
}

/// Whatever is neither released nor still locked has gone back to the
/// sponsor. Derived rather than counted so a cancelled grant's unstarted terms
/// (which may have no refunded term rows) are included.
function refundedAmount(row: GrantWithTerms): number {
  return Math.max(0, committed(row.grant) - releasedAmount(row) - Number(row.grant.locked_amount));
}

/// When a grant stopped running: the latest settlement time any of its terms
/// records. Null for a closed grant that never recorded one.
function closedAt(terms: Term[]): number | null {
  let latest = 0;
  for (const t of terms) {
    if (t.status === "released" || t.status === "refunded") {
      latest = Math.max(latest, t.release_after || 0, t.attested_at || 0);
    }
  }
  return latest > 0 ? latest : null;
}

/// How long a grant has run: creation until now while active, creation until
/// its last settlement once completed or cancelled.
export function grantDurationSeconds(row: GrantWithTerms, nowSeconds: number): number | null {
  const { grant, terms } = row;
  if (!grant.created_at) return null;
  const end = grant.status === "active" ? nowSeconds : closedAt(terms);
  if (end === null) return null;
  return Math.max(0, end - grant.created_at);
}

export function computePortfolioAnalytics(
  rows: readonly GrantWithTerms[],
  nowSeconds: number,
): PortfolioAnalytics {
  const tokenCounts = new Map<string, number>();
  for (const { grant } of rows) {
    tokenCounts.set(grant.token, (tokenCounts.get(grant.token) ?? 0) + 1);
  }
  let primaryToken: string | null = null;
  let best = 0;
  for (const [token, count] of tokenCounts) {
    if (count > best) {
      primaryToken = token;
      best = count;
    }
  }

  const durations = rows
    .map((r) => grantDurationSeconds(r, nowSeconds))
    .filter((d): d is number => d !== null);

  const primaryRows = rows.filter((r) => r.grant.token === primaryToken);
  const sum = (f: (r: GrantWithTerms) => number) => primaryRows.reduce((acc, r) => acc + f(r), 0);

  let running = 0;
  const fundingTimeline = [...primaryRows]
    .sort((a, b) => a.grant.created_at - b.grant.created_at || a.grant.grant_id - b.grant.grant_id)
    .map(({ grant }) => {
      running += committed(grant);
      return { at: grant.created_at, cumulative: running, grantId: grant.grant_id };
    });

  return {
    grantsTotal: rows.length,
    activeGrants: rows.filter((r) => r.grant.status === "active").length,
    completedGrants: rows.filter((r) => r.grant.status === "completed").length,
    cancelledGrants: rows.filter((r) => r.grant.status === "cancelled").length,
    funded: rows.map((r) => ({ token: r.grant.token, amount: String(committed(r.grant)) })),
    released: rows.map((r) => ({ token: r.grant.token, amount: String(releasedAmount(r)) })),
    escrowed: rows.map((r) => ({
      token: r.grant.token,
      amount: String(Number(r.grant.locked_amount)),
    })),
    refunded: rows.map((r) => ({ token: r.grant.token, amount: String(refundedAmount(r)) })),
    termsTotal: rows.reduce((acc, r) => acc + r.grant.terms_total, 0),
    termsReleased: rows.reduce(
      (acc, r) => acc + r.terms.filter((t) => t.status === "released").length,
      0,
    ),
    averageDurationSeconds:
      durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
    primaryToken,
    otherTokenGrants: rows.length - primaryRows.length,
    primaryBreakdown: {
      released: sum(releasedAmount),
      escrowed: sum((r) => Number(r.grant.locked_amount)),
      refunded: sum(refundedAmount),
      funded: sum((r) => committed(r.grant)),
    },
    fundingTimeline,
  };
}
