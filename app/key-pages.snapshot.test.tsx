import { describe, expect, it, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolveAsync } from "@/test/resolveAsync";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error("notFound");
  },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  const NOW = 1_760_000_000;
  const grant = {
    grant_id: 7,
    sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    token: "CTOKEN",
    term_amount: "10000000",
    terms_total: 4,
    next_term: 1,
    status: "active",
    created_at: NOW - 86_400 * 10,
    locked_amount: "30000000",
  };
  const terms = [
    {
      grant_id: 7,
      term_index: 0,
      status: "released",
      attested_at: NOW - 86_400 * 8,
      release_after: NOW - 86_400 * 6,
    },
    {
      grant_id: 7,
      term_index: 1,
      status: "attested",
      attested_at: NOW - 3_600,
      release_after: NOW + 3_600,
    },
    {
      grant_id: 7,
      term_index: 2,
      status: "pending",
      attested_at: 0,
      release_after: 0,
    },
  ];
  const dueTerm = {
    grant_id: 7,
    term_index: 1,
    release_after: NOW - 3_600,
    institution: grant.institution,
    term_amount: grant.term_amount,
    token: grant.token,
  };
  return {
    ...actual,
    api: {
      stats: vi.fn().mockResolvedValue({
        institutions_total: 4,
        institutions_live: 3,
        grants_total: 12,
        grants_active: 5,
        terms_released: 21,
        terms_disputed: 1,
        terms_refunded: 2,
      }),
      grants: vi.fn().mockResolvedValue([grant]),
      activity: vi.fn().mockResolvedValue([
        {
          ledger: 12345,
          tx_hash: "abc123",
          contract: "CESCOW",
          event: "term_released",
          payload: { grant_id: 7, term_index: 0 },
          seen_at: "2026-01-15T12:00:00Z",
        },
      ]),
      dueGrants: vi.fn().mockResolvedValue([dueTerm]),
      grant: vi.fn().mockResolvedValue(grant),
      terms: vi.fn().mockResolvedValue(terms),
      institution: vi.fn().mockResolvedValue({
        address: grant.institution,
        payout: "GPAYOUT",
        name: "Example University",
        country: "NG",
        status: "verified",
        registered_at: NOW - 86_400 * 100,
      }),
    },
  };
});

vi.mock("@/lib/token", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/token")>();
  return {
    ...actual,
    getTokenMetadata: vi.fn().mockResolvedValue({
      symbol: "XLM",
      decimals: 7,
      name: "Stellar Lumens",
    }),
  };
});

import Dashboard from "./(dashboard)/page";
import GrantDetail from "./grants/[id]/page";
import PortfolioPage from "./portfolio/page";

async function renderPage(element: ReactNode): Promise<string> {
  const resolved = await resolveAsync(element);
  return renderToStaticMarkup(resolved.node as ReactElement);
}

describe("key page markup snapshots", () => {
  it("dashboard", async () => {
    const html = await renderPage(await Dashboard());
    expect(html).toMatchSnapshot();
  });

  it("grant detail", async () => {
    const html = await renderPage(await GrantDetail({ params: Promise.resolve({ id: "7" }) }));
    expect(html).toMatchSnapshot();
  });

  it("portfolio", async () => {
    const html = await renderPage(PortfolioPage());
    expect(html).toMatchSnapshot();
  });
});
