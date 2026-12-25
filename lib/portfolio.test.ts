import { describe, expect, it } from "vitest";
import type { Grant, Term } from "./api";
import { computePortfolioAnalytics, grantDurationSeconds, type GrantWithTerms } from "./portfolio";

const NOW = 1_760_000_000;
const DAY = 86_400;

function grant(overrides: Partial<Grant>): Grant {
  return {
    grant_id: 1,
    sponsor: "GSPONSOR",
    beneficiary: "GSTUDENT",
    institution: "GSCHOOL",
    token: "CXLM",
    term_amount: "100",
    terms_total: 4,
    next_term: 0,
    status: "active",
    created_at: NOW - 10 * DAY,
    locked_amount: "400",
    ...overrides,
  };
}

function term(grant_id: number, term_index: number, status: string, at = 0): Term {
  return { grant_id, term_index, status, attested_at: at, release_after: at ? at + DAY : 0 };
}

const rows: GrantWithTerms[] = [
  // Active: 1 of 4 released, 300 locked.
  {
    grant: grant({ grant_id: 1, next_term: 1, locked_amount: "300", created_at: NOW - 10 * DAY }),
    terms: [
      term(1, 0, "released", NOW - 5 * DAY),
      term(1, 1, "attested", NOW - DAY),
      term(1, 2, "pending"),
    ],
  },
  // Completed: 2 of 2 released over 30 days.
  {
    grant: grant({
      grant_id: 2,
      term_amount: "50",
      terms_total: 2,
      next_term: 2,
      status: "completed",
      locked_amount: "0",
      created_at: NOW - 60 * DAY,
    }),
    terms: [term(2, 0, "released", NOW - 45 * DAY), term(2, 1, "released", NOW - 31 * DAY)],
  },
  // Cancelled after one release; the rest went back to the sponsor.
  {
    grant: grant({
      grant_id: 3,
      term_amount: "10",
      terms_total: 3,
      next_term: 1,
      status: "cancelled",
      locked_amount: "0",
      created_at: NOW - 20 * DAY,
    }),
    terms: [term(3, 0, "released", NOW - 15 * DAY), term(3, 1, "refunded"), term(3, 2, "refunded")],
  },
  // Another token: excluded from the charts but counted in totals.
  {
    grant: grant({
      grant_id: 4,
      token: "CUSDC",
      term_amount: "7",
      terms_total: 1,
      created_at: NOW - DAY,
      locked_amount: "7",
    }),
    terms: [term(4, 0, "pending")],
  },
];

describe("grantDurationSeconds", () => {
  it("measures active grants up to now", () => {
    expect(grantDurationSeconds(rows[0], NOW)).toBe(10 * DAY);
  });

  it("measures closed grants to their last settlement", () => {
    // Last release_after = attested (NOW - 31d) + 1d.
    expect(grantDurationSeconds(rows[1], NOW)).toBe(30 * DAY);
  });

  it("has no duration for a closed grant without settlement times", () => {
    const row = { grant: grant({ status: "cancelled" }), terms: [term(1, 0, "refunded")] };
    expect(grantDurationSeconds(row, NOW)).toBeNull();
  });
});

describe("computePortfolioAnalytics", () => {
  const a = computePortfolioAnalytics(rows, NOW);

  it("counts grants by status", () => {
    expect(a).toMatchObject({
      grantsTotal: 4,
      activeGrants: 2,
      completedGrants: 1,
      cancelledGrants: 1,
    });
  });

  it("totals per token", () => {
    const sum = (items: { token: string; amount: string }[], token: string) =>
      items.filter((i) => i.token === token).reduce((s, i) => s + Number(i.amount), 0);
    expect(sum(a.funded, "CXLM")).toBe(400 + 100 + 30);
    expect(sum(a.released, "CXLM")).toBe(100 + 100 + 10);
    expect(sum(a.escrowed, "CXLM")).toBe(300);
    expect(sum(a.refunded, "CXLM")).toBe(20);
    expect(sum(a.funded, "CUSDC")).toBe(7);
  });

  it("counts released terms", () => {
    expect(a.termsReleased).toBe(4);
    expect(a.termsTotal).toBe(4 + 2 + 3 + 1);
  });

  it("averages grant durations", () => {
    // Active 10d, completed 30d, cancelled 20d→(NOW-14d) = 6d, other token 1d.
    expect(a.averageDurationSeconds).toBe(((10 + 30 + 6 + 1) * DAY) / 4);
  });

  it("charts the primary token only, with a balanced breakdown", () => {
    expect(a.primaryToken).toBe("CXLM");
    expect(a.otherTokenGrants).toBe(1);
    const { released, escrowed, refunded, funded } = a.primaryBreakdown;
    expect({ released, escrowed, refunded, funded }).toEqual({
      released: 210,
      escrowed: 300,
      refunded: 20,
      funded: 530,
    });
    expect(released + escrowed + refunded).toBe(funded);
  });

  it("builds a cumulative funding timeline oldest first", () => {
    expect(a.fundingTimeline.map((p) => [p.grantId, p.cumulative])).toEqual([
      [2, 100],
      [3, 130],
      [1, 530],
    ]);
  });

  it("handles an empty portfolio", () => {
    const empty = computePortfolioAnalytics([], NOW);
    expect(empty.primaryToken).toBeNull();
    expect(empty.averageDurationSeconds).toBeNull();
    expect(empty.fundingTimeline).toEqual([]);
  });
});
