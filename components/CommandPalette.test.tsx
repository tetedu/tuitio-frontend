// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Grant, Institution } from "@/lib/api";

const { grantsMock, institutionsMock, pushMock, refreshMock, connectMock } = vi.hoisted(() => ({
  grantsMock: vi.fn(),
  institutionsMock: vi.fn(),
  pushMock: vi.fn(),
  refreshMock: vi.fn(),
  connectMock: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  api: { grants: grantsMock, institutions: institutionsMock },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({ address: null, connect: connectMock }),
}));

import { CommandPalette } from "./CommandPalette";

const grant: Grant = {
  grant_id: 42,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKEN",
  term_amount: "10000000",
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: "30000000",
};

const institution: Institution = {
  address: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  payout: "GPAYOUT",
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: 1_760_000_000,
};

beforeEach(() => {
  grantsMock.mockReset().mockResolvedValue([grant]);
  institutionsMock.mockReset().mockResolvedValue([institution]);
  pushMock.mockReset();
  refreshMock.mockReset();
  connectMock.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("CommandPalette (#161)", () => {
  it("opens with Cmd+K and closes with Escape", async () => {
    render(<CommandPalette />);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    expect(screen.getByRole("dialog", { name: "Command palette" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Search commands" })).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens with Ctrl+K and via the header trigger", () => {
    render(<CommandPalette />);
    fireEvent.keyDown(window, { key: "K", ctrlKey: true });
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: "Open command palette" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("ignores Cmd/Ctrl+K when unexpected modifiers are held", () => {
    render(<CommandPalette />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true, altKey: true });
    fireEvent.keyDown(window, { key: "k", metaKey: true, shiftKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("fuzzy-searches grants and navigates with Enter", async () => {
    render(<CommandPalette />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => expect(grantsMock).toHaveBeenCalled());

    const input = screen.getByRole("combobox", { name: "Search commands" });
    fireEvent.change(input, { target: { value: "g42" } });

    const option = await screen.findByRole("option", { name: /Grant #42/ });
    expect(option.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(input, { key: "Enter" });
    expect(pushMock).toHaveBeenCalledWith("/grants/42");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("searches institutions and supports arrow-key selection", async () => {
    render(<CommandPalette />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await waitFor(() => expect(institutionsMock).toHaveBeenCalled());

    const input = screen.getByRole("combobox", { name: "Search commands" });
    fireEvent.change(input, { target: { value: "example" } });

    const option = await screen.findByRole("option", { name: /Example University/ });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(option.getAttribute("aria-selected")).toBe("true");

    fireEvent.click(option);
    expect(pushMock).toHaveBeenCalledWith(`/institutions/${institution.address}`);
  });

  it("runs actions such as refreshing data", async () => {
    render(<CommandPalette />);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    const input = screen.getByRole("combobox", { name: "Search commands" });
    fireEvent.change(input, { target: { value: "refresh" } });

    const option = await screen.findByRole("option", { name: /Refresh data/ });
    fireEvent.click(option);
    expect(refreshMock).toHaveBeenCalledOnce();
  });
});
