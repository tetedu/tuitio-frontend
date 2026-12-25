// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const { registryClient, admin, verify, suspend, institutions, institution } = vi.hoisted(() => ({
  registryClient: vi.fn(),
  admin: vi.fn(),
  verify: vi.fn(),
  suspend: vi.fn(),
  institutions: vi.fn(),
  institution: vi.fn(),
}));

let walletAddress: string | null = "GADMIN";

vi.mock("@/lib/contracts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/contracts")>();
  return {
    ...actual,
    registryClient,
  };
});

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: { institutions, institution },
  };
});

vi.mock("./WalletProvider", () => ({
  useWallet: () => ({
    address: walletAddress,
    connecting: false,
    error: null,
    connect: vi.fn(),
  }),
  freighterSigner: vi.fn(() => vi.fn()),
}));

// TxResult polls the indexer; stub it so the panel renders without polling.
vi.mock("./TxResult", () => ({
  TxResult: ({ hash }: { hash: string }) => <div data-testid="tx-result">{hash}</div>,
}));

import { RegistryAdminPanel } from "./RegistryAdminPanel";

const PENDING = {
  address: "GPENDINGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  payout: "GPAYOUTPENDINGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  name: "Pending College",
  country: "NG",
  status: "pending",
  registered_at: 1_760_000_000,
};

const VERIFIED = {
  address: "GVERIFIEDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  payout: "GPAYOUTVERIFIEDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  name: "Verified University",
  country: "NG",
  status: "verified",
  registered_at: 1_760_000_000,
};

function sentTx(hash: string) {
  return {
    signAndSend: vi.fn().mockResolvedValue({ sendTransactionResponse: { hash } }),
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  walletAddress = "GADMIN";
});

describe("RegistryAdminPanel (#13)", () => {
  it("renders nothing when the connected wallet is not the registry admin", async () => {
    walletAddress = "GNOTADMIN";
    admin.mockResolvedValue({ result: "GADMIN" });
    registryClient.mockResolvedValue({ admin, verify, suspend });
    institutions.mockResolvedValue([PENDING, VERIFIED]);

    render(<RegistryAdminPanel />);
    await waitFor(() => expect(admin).toHaveBeenCalledOnce());
    expect(screen.queryByText("Registry administration")).toBeNull();
  });

  it("renders pending and verified institutions for the admin", async () => {
    admin.mockResolvedValue({ result: "GADMIN" });
    registryClient.mockResolvedValue({ admin, verify, suspend });
    institutions.mockResolvedValue([PENDING, VERIFIED]);

    render(<RegistryAdminPanel />);
    expect(await screen.findByText("Registry administration")).toBeTruthy();
    expect(await screen.findByText("Pending College")).toBeTruthy();
    expect(screen.getByText("Verified University")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Verify" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Suspend" })).toBeTruthy();
  });

  it("verifies a pending institution through the registry client", async () => {
    admin.mockResolvedValue({ result: "GADMIN" });
    verify.mockResolvedValue(sentTx("verify-hash"));
    registryClient.mockResolvedValue({ admin, verify, suspend });
    institutions.mockResolvedValue([PENDING]);

    render(<RegistryAdminPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Verify" }));

    await waitFor(() => expect(verify).toHaveBeenCalledWith({ institution: PENDING.address }));
    expect(await screen.findByTestId("tx-result")).toHaveProperty("textContent", "verify-hash");
  });

  it("suspends only after a confirmation explaining that payouts are blocked", async () => {
    admin.mockResolvedValue({ result: "GADMIN" });
    suspend.mockResolvedValue(sentTx("suspend-hash"));
    registryClient.mockResolvedValue({ admin, verify, suspend });
    institutions.mockResolvedValue([VERIFIED]);

    render(<RegistryAdminPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Suspend" }));

    expect(suspend).not.toHaveBeenCalled();
    expect(screen.getByText(/blocks new grants and stops tuition payouts/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Yes, suspend" }));
    await waitFor(() => expect(suspend).toHaveBeenCalledWith({ institution: VERIFIED.address }));
    expect(await screen.findByTestId("tx-result")).toHaveProperty("textContent", "suspend-hash");
  });
});
