// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { register, registryClient, institution, wallet } = vi.hoisted(() => ({
  register: vi.fn(),
  registryClient: vi.fn(),
  institution: vi.fn(),
  wallet: {
    address: "GAXFJ6BVLE3NOPSXUJJVDGNH3VKNGKZTNB7WNNRAPXPUQ4P45A3NCLSV" as string | null,
  },
}));

vi.mock("@/lib/contracts", () => ({ registryClient }));
vi.mock("@/lib/api", () => ({ api: { institution } }));
vi.mock("./TxResult", () => ({ TxResult: ({ hash }: { hash: string }) => <p>tx {hash}</p> }));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({
    address: wallet.address,
    walletName: "xBull",
    connecting: false,
    error: null,
    connect: vi.fn(),
  }),
  walletSigner: vi.fn(() => vi.fn()),
}));

import { InstitutionOnboarding } from "./InstitutionOnboarding";

const ME = "GAXFJ6BVLE3NOPSXUJJVDGNH3VKNGKZTNB7WNNRAPXPUQ4P45A3NCLSV";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  wallet.address = ME;
});

describe("InstitutionOnboarding", () => {
  it("starts at the wallet step when nothing is connected", () => {
    wallet.address = null;
    render(<InstitutionOnboarding />);
    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Connect wallet" })).toBeTruthy();
    expect(screen.getByText("Which wallet should I use?")).toBeTruthy();
  });

  it("takes a new institution to registration, validates, and registers", async () => {
    institution.mockRejectedValue(new Error("404"));
    registryClient.mockResolvedValue({ register });
    register.mockResolvedValue({
      signAndSend: vi.fn().mockResolvedValue({ sendTransactionResponse: { hash: "reg123" } }),
    });
    render(<InstitutionOnboarding />);

    await screen.findByText("Step 2 of 4");
    expect(screen.getByText("What happens when I register?")).toBeTruthy();
    // Payout defaults to the connected wallet.
    expect((screen.getByLabelText("Payout address") as HTMLInputElement).value).toBe(ME);

    fireEvent.click(screen.getByRole("button", { name: "Register institution" }));
    expect(screen.getByText("Enter your institution's official name.")).toBeTruthy();
    expect(screen.getByText(/two-letter ISO country code/)).toBeTruthy();
    expect(register).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Institution name"), {
      target: { value: "  Example   University " },
    });
    fireEvent.change(screen.getByLabelText("Country code"), { target: { value: "ng" } });
    fireEvent.click(screen.getByRole("button", { name: "Register institution" }));

    await screen.findByText("tx reg123");
    expect(register).toHaveBeenCalledWith({
      caller: ME,
      payout: ME,
      name: "Example University",
      country: "NG",
    });

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText("Your role in the escrow lifecycle")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "I understand" }));
    expect(screen.getByText("Step 4 of 4")).toBeTruthy();
    expect(screen.getByText(/on its way to the indexer/)).toBeTruthy();
  });

  it("skips a registered institution ahead to its role and shows verification", async () => {
    institution.mockResolvedValue({
      address: ME,
      payout: ME,
      name: "Example University",
      country: "NG",
      status: "pending",
      registered_at: 1,
    });
    render(<InstitutionOnboarding />);
    await screen.findByText("Step 3 of 4");
    fireEvent.click(screen.getByRole("button", { name: "I understand" }));
    expect(screen.getByText(/registered and awaiting verification/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Go to institution dashboard" }).getAttribute("href"),
    ).toBe("/institution");
  });
});
