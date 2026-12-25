// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const DAY = 86_400;
const now = Math.floor(Date.now() / 1000);

const { rowsRef } = vi.hoisted(() => ({ rowsRef: { current: [] as unknown[] } }));

vi.mock("./WalletProvider", () => ({
  useWallet: () => ({ address: "GSPONSOR", connecting: false, connect: vi.fn() }),
}));
vi.mock("./RoleGrants", () => ({
  useRoleGrants: () => ({ rows: rowsRef.current, error: null, reload: vi.fn() }),
  GrantCard: ({ row }: { row: { grant: { grant_id: number } } }) => (
    <div>card {row.grant.grant_id}</div>
  ),
}));
vi.mock("./useTokenMetadata", () => ({
  useTokenMetadataMap: () => new Map([["CXLM", { symbol: "XLM", decimals: 0, name: "XLM" }]]),
}));

import { SponsorPortfolio } from "./SponsorPortfolio";

function row(id: number, status: string, created: number, released: number, termsTotal = 4) {
  const terms = Array.from({ length: termsTotal }, (_, i) => ({
    grant_id: id,
    term_index: i,
    status: i < released ? "released" : "pending",
    attested_at: i < released ? created + (i + 1) * DAY : 0,
    release_after: i < released ? created + (i + 2) * DAY : 0,
  }));
  return {
    grant: {
      grant_id: id,
      sponsor: "GSPONSOR",
      beneficiary: "GSTUDENT",
      institution: "GSCHOOL",
      token: "CXLM",
      term_amount: "100",
      terms_total: termsTotal,
      next_term: released,
      status,
      created_at: created,
      locked_amount: status === "active" ? (termsTotal - released) * 100 : 0,
    },
    terms,
  };
}

afterEach(cleanup);

describe("SponsorPortfolio analytics", () => {
  it("shows summary cards and mini-charts for the portfolio", () => {
    rowsRef.current = [row(1, "active", now - 10 * DAY, 1), row(2, "completed", now - 40 * DAY, 4)];
    render(<SponsorPortfolio />);

    const card = (label: string) => screen.getByText(label).parentElement!.textContent;
    expect(card("Total funded")).toContain("800 XLM");
    expect(card("Total released")).toContain("500 XLM");
    expect(card("Total released")).toContain("5 of 8 terms");
    expect(card("Active grants")).toMatch(/^1/);
    // Active 10d to now; completed ran 40d → last release_after (created + 5d) = 5d.
    expect(card("Avg. grant duration")).toMatch(/^7d 12h/);

    expect(screen.getByText("Where your funding is")).toBeTruthy();
    expect(screen.getByText("Funding over time")).toBeTruthy();
    expect(screen.getByRole("row", { name: /Released to institutions/ }).textContent).toContain(
      "63%",
    );
    expect(screen.getByText("card 1")).toBeTruthy();
    expect(screen.getByText("card 2")).toBeTruthy();
  });

  it("reveals a tooltip on a funding segment", () => {
    rowsRef.current = [row(1, "active", now - 10 * DAY, 2)];
    render(<SponsorPortfolio />);
    fireEvent.focus(screen.getByLabelText("Still in escrow: 200 XLM"));
    expect(screen.getByRole("tooltip").textContent).toContain("Still in escrow: 200 XLM");
  });
});
