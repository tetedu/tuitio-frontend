// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Grant } from "@/lib/api";

const { grantsMock } = vi.hoisted(() => ({ grantsMock: vi.fn() }));

vi.mock("@/lib/api", () => ({ api: { grants: grantsMock } }));
vi.mock("./useTokenMetadata", () => ({
  useTokenMetadata: () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" }),
}));
vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: function MockLink({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) {
      return React.createElement("a", { href, ...props }, children);
    },
  };
});

import { GrantsList } from "./GrantsList";

const grant = (over: Partial<Grant> = {}): Grant => ({
  grant_id: 1,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKEN",
  term_amount: 10_000_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: 30_000_000,
  ...over,
});

beforeEach(() => {
  grantsMock.mockReset();
  grantsMock.mockResolvedValue([grant()]);
});

afterEach(() => {
  cleanup();
});

describe("GrantsList filters and sort (#38, #39)", () => {
  it("renders the initial grants with copy affordance", () => {
    render(<GrantsList initialGrants={[grant()]} />);
    expect(screen.getByRole("link", { name: "Grant #1" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy sponsor address" })).toBeTruthy();
  });

  it("sends the selected status filter to the backend", async () => {
    render(<GrantsList initialGrants={[grant()]} />);
    fireEvent.change(screen.getByLabelText("Filter by status"), {
      target: { value: "active" },
    });
    await waitFor(() =>
      expect(grantsMock).toHaveBeenCalledWith({ status: "active", order: "newest" }),
    );
  });

  it("sends the selected sort order through the API order param", async () => {
    render(<GrantsList initialGrants={[grant()]} />);
    fireEvent.change(screen.getByLabelText("Sort grants"), {
      target: { value: "most-funded" },
    });
    await waitFor(() =>
      expect(grantsMock).toHaveBeenCalledWith({ order: "most-funded" }),
    );
  });

  it("debounces the sponsor address filter before querying the backend", async () => {
    grantsMock.mockResolvedValue([
      grant({
        grant_id: 9,
        sponsor: "GOTHERSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      }),
    ]);
    render(<GrantsList initialGrants={[grant()]} />);
    fireEvent.change(screen.getByLabelText("Filter by sponsor address"), {
      target: { value: " GOTHERSPONSOR " },
    });
    await waitFor(
      () => expect(grantsMock).toHaveBeenCalledWith({ sponsor: "GOTHERSPONSOR", order: "newest" }),
      { timeout: 1500 },
    );
    await waitFor(() => expect(screen.getByRole("link", { name: "Grant #9" })).toBeTruthy());
  });

  it("searches the loaded grants by free text without another request", async () => {
    render(
      <GrantsList
        initialGrants={[grant({ grant_id: 1 }), grant({ grant_id: 2, status: "completed" })]}
      />,
    );
    fireEvent.change(screen.getByLabelText("Search grants"), {
      target: { value: "completed" },
    });
    await waitFor(
      () => expect(screen.queryByRole("link", { name: "Grant #1" })).toBeNull(),
      { timeout: 1500 },
    );
    expect(screen.getByRole("link", { name: "Grant #2" })).toBeTruthy();
    expect(grantsMock).not.toHaveBeenCalled();
  });
});
