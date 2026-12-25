// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const { wallet, institution, grants, getConfig, nav } = vi.hoisted(() => ({
  wallet: { address: null as string | null },
  institution: vi.fn(),
  grants: vi.fn(),
  getConfig: vi.fn(),
  nav: { pathname: "/" },
}));

vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("@/lib/api", () => ({ api: { institution, grants } }));
vi.mock("@/lib/contracts", () => ({
  escrowClient: async () => ({ get_config: getConfig }),
}));
vi.mock("./WalletProvider", () => ({
  useWallet: () => wallet,
  freighterSigner: vi.fn(),
}));

import { QuickActions } from "./QuickActions";

// The list is display:none on mobile until opened, but jsdom loads no
// stylesheet, so links are always queryable; the classes carry that state.
const labels = () => screen.getAllByRole("link").map((a) => a.textContent);

beforeEach(() => {
  wallet.address = null;
  nav.pathname = "/";
  institution.mockRejectedValue(new Error("404"));
  grants.mockResolvedValue([]);
  getConfig.mockResolvedValue({ result: { admin: "GADMIN" } });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("QuickActions", () => {
  it("offers funding and sweeping without a wallet, and looks nothing up", () => {
    render(<QuickActions />);
    expect(labels()).toEqual(["Create grant", "Sweep due terms"]);
    expect(institution).not.toHaveBeenCalled();
    expect(getConfig).not.toHaveBeenCalled();
  });

  it("offers attestation to a registered institution", async () => {
    wallet.address = "GSCHOOL";
    institution.mockResolvedValue({ address: "GSCHOOL" });
    render(<QuickActions />);
    expect(labels()).toEqual(["Sweep due terms"]);
    await waitFor(() => expect(labels()).toEqual(["Attest term", "Sweep due terms"]));
  });

  it("offers disputes to the admin named by the escrow contract", async () => {
    wallet.address = "GADMIN";
    render(<QuickActions />);
    await waitFor(() => expect(labels()).toEqual(["Sweep due terms", "View disputes"]));
  });

  it("falls back to the sponsor actions when every lookup fails", async () => {
    wallet.address = "GANYONE";
    grants.mockRejectedValue(new Error("502"));
    getConfig.mockRejectedValue(new Error("rpc down"));
    render(<QuickActions />);
    await waitFor(() => expect(labels()).toEqual(["Create grant", "Sweep due terms"]));
  });

  it("drops the previous wallet's actions as soon as the address changes", async () => {
    wallet.address = "GADMIN";
    const { rerender } = render(<QuickActions />);
    await screen.findByRole("link", { name: "View disputes" });
    wallet.address = "GSPONSOR";
    rerender(<QuickActions />);
    expect(screen.queryByRole("link", { name: "View disputes" })).toBeNull();
    await screen.findByRole("link", { name: "Create grant" });
  });

  it("collapses behind a toggle that Escape and navigation close again", () => {
    render(
      // jsdom cannot navigate, so stop the link click before it tries.
      <div onClick={(e) => e.preventDefault()}>
        <QuickActions />
      </div>,
    );
    const list = screen.getByRole("list");
    const toggle = screen.getByRole("button", { name: "Quick actions" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-controls")).toBe(list.id);
    expect(list.classList.contains("hidden")).toBe(true);
    expect(list.classList.contains("sm:flex")).toBe(true);

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(list.classList.contains("hidden")).toBe(false);

    fireEvent.keyDown(screen.getAllByRole("link")[0], { key: "Escape" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle);

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("link", { name: "Create grant" }));
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("marks the action for the current page", () => {
    nav.pathname = "/sponsor";
    render(<QuickActions />);
    expect(screen.getByRole("link", { name: "Create grant" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });
});
