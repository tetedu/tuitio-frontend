// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

// Fixed, valid test addresses (vi.mock factories run before module constants).
const { createGrant, escrowClient, SPONSOR, SCHOOL_A, SCHOOL_B, STUDENT } = vi.hoisted(() => ({
  createGrant: vi.fn(),
  escrowClient: vi.fn(),
  SPONSOR: "GAXFJ6BVLE3NOPSXUJJVDGNH3VKNGKZTNB7WNNRAPXPUQ4P45A3NCLSV",
  SCHOOL_A: "GA3UDFTGDDROTTZWOBCE2T2OEKXEYWIHXAJO4C54YYKO3YYA4Y67GNQP",
  SCHOOL_B: "GA6Y6NF6VQSVYLBCJL63YKGR7RNIMAL3RKURK7BXK44WYIIH5O3OOZ7L",
  STUDENT: "GCAFNVVY7LAIHHKMOWFKPDFR7WJWMNJ5LVZZNJBKXSY3LS6QFLI6Z22X",
}));

vi.mock("@/lib/contracts", () => ({ escrowClient }));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({ address: SPONSOR, connecting: false, error: null, connect: vi.fn() }),
  walletSigner: vi.fn(() => vi.fn()),
}));
vi.mock("./useTokenMetadata", () => ({
  useTokenMetadata: () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" }),
}));
vi.mock("./TxResult", () => ({
  TxResult: ({ hash }: { hash: string }) => <p>tx {hash}</p>,
}));
vi.mock("@/lib/api", () => ({
  api: {
    institutions: vi.fn().mockResolvedValue([
      {
        address: SCHOOL_A,
        payout: SCHOOL_A,
        name: "Alpha College",
        country: "NG",
        status: "verified",
        registered_at: 1,
      },
      {
        address: SCHOOL_B,
        payout: SCHOOL_B,
        name: "Beta Institute",
        country: "KE",
        status: "verified",
        registered_at: 1,
      },
      {
        address: "GPENDING",
        payout: "GPENDING",
        name: "Pending School",
        country: "GH",
        status: "pending",
        registered_at: 1,
      },
    ]),
    grants: vi.fn().mockResolvedValue([]),
  },
}));

import { CreateGrantForm } from "./CreateGrantForm";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const cont = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }));
const back = () => fireEvent.click(screen.getByRole("button", { name: "Back" }));

describe("CreateGrantForm wizard", () => {
  it("lists only verified institutions and preselects the first", async () => {
    render(<CreateGrantForm />);
    await screen.findByText("Alpha College");
    expect(screen.getByText("Beta Institute")).toBeTruthy();
    expect(screen.queryByText("Pending School")).toBeNull();
    expect((screen.getByRole("radio", { name: /Alpha College/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
  });

  it("validates each step before advancing and keeps data when going back", async () => {
    render(<CreateGrantForm />);
    await screen.findByText("Beta Institute");
    fireEvent.click(screen.getByRole("radio", { name: /Beta Institute/ }));
    cont();

    // Step 2: blocked until the beneficiary is valid.
    expect(screen.getByText("Step 2 of 4")).toBeTruthy();
    cont();
    expect(screen.getByText("Enter the student's Stellar address.")).toBeTruthy();
    expect(screen.getByText("Step 2 of 4")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Student address (beneficiary)"), {
      target: { value: "GNOTVALID" },
    });
    cont();
    expect(screen.getByText(/not a valid Stellar address/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Student address (beneficiary)"), {
      target: { value: STUDENT },
    });
    fireEvent.change(screen.getByLabelText("Number of terms"), { target: { value: "4" } });
    cont();

    // Step 3, then back to step 2 and step 1: nothing is lost.
    expect(screen.getByText("Step 3 of 4")).toBeTruthy();
    back();
    expect((screen.getByLabelText("Student address (beneficiary)") as HTMLInputElement).value).toBe(
      STUDENT,
    );
    expect((screen.getByLabelText("Number of terms") as HTMLInputElement).value).toBe("4");
    back();
    expect(
      (screen.getByRole("radio", { name: /Beta Institute/ }) as HTMLInputElement).checked,
    ).toBe(true);
    cont();
    cont();

    fireEvent.change(screen.getByLabelText("Amount per term (XLM)"), { target: { value: "0" } });
    cont();
    expect(screen.getByText(/greater than zero/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Amount per term (XLM)"), { target: { value: "25" } });
    cont();

    // Review shows everything that was entered.
    expect(screen.getByText("Step 4 of 4")).toBeTruthy();
    expect(screen.getByText("Beta Institute (KE)")).toBeTruthy();
    expect(screen.getByText(STUDENT)).toBeTruthy();
    expect(screen.getByText("100 XLM")).toBeTruthy();
  });

  it("submits the grant from the review step", async () => {
    escrowClient.mockResolvedValue({ create_grant: createGrant });
    createGrant.mockResolvedValue({
      signAndSend: vi.fn().mockResolvedValue({ sendTransactionResponse: { hash: "abc123" } }),
    });
    render(<CreateGrantForm />);
    await screen.findByText("Alpha College");
    cont();
    fireEvent.change(screen.getByLabelText("Student address (beneficiary)"), {
      target: { value: STUDENT },
    });
    cont();
    cont();
    fireEvent.click(screen.getByRole("button", { name: "Fund grant" }));

    await screen.findByText("tx abc123");
    expect(createGrant).toHaveBeenCalledWith({
      sponsor: SPONSOR,
      beneficiary: STUDENT,
      institution: SCHOOL_A,
      token_id: expect.any(String),
      term_amount: BigInt(50 * 10 ** 7),
      terms_total: 3,
    });
    expect(screen.getByText("Grant submitted")).toBeTruthy();
  });

  it("lets a completed step be revisited from the progress bar", async () => {
    render(<CreateGrantForm />);
    await screen.findByText("Alpha College");
    cont();
    await waitFor(() => expect(screen.getByText("Step 2 of 4")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Select institution/ }));
    expect(screen.getByText("Step 1 of 4")).toBeTruthy();
  });
});
