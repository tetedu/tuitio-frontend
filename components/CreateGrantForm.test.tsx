// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const addr = (prefix: string) => prefix + "A".repeat(56 - prefix.length);
const SPONSOR = addr("GSPONSOR");
const STUDENT = addr("GSTUDENT");
const SCHOOL = addr("GSCHOOL");

const { institutionsMock, grantsMock, escrowClient, createGrant } = vi.hoisted(() => ({
  institutionsMock: vi.fn(),
  grantsMock: vi.fn(),
  escrowClient: vi.fn(),
  createGrant: vi.fn(),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: { institutions: institutionsMock, grants: grantsMock },
  };
});
vi.mock("@/lib/contracts", () => ({ escrowClient }));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({
    address: SPONSOR,
    connecting: false,
    error: null,
    connect: vi.fn(),
  }),
  freighterSigner: vi.fn(() => vi.fn()),
}));
vi.mock("./useTokenMetadata", () => ({
  useTokenMetadata: () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" }),
}));

import { CreateGrantForm } from "./CreateGrantForm";

function fillForm(container: HTMLElement, values: {
  beneficiary?: string;
  amount?: string;
  terms?: string;
}) {
  if (values.beneficiary !== undefined) {
    fireEvent.change(screen.getByPlaceholderText("G…"), {
      target: { value: values.beneficiary },
    });
  }
  if (values.amount !== undefined) {
    fireEvent.change(
      container.querySelector('input[inputmode="decimal"]')!,
      { target: { value: values.amount } },
    );
  }
  if (values.terms !== undefined) {
    fireEvent.change(
      container.querySelector('input[inputmode="numeric"]')!,
      { target: { value: values.terms } },
    );
  }
}

beforeEach(() => {
  institutionsMock.mockReset().mockResolvedValue([
    {
      address: SCHOOL,
      payout: addr("GPAYOUT"),
      name: "Example University",
      country: "NG",
      status: "verified",
      registered_at: 1_760_000_000,
    },
  ]);
  grantsMock.mockReset().mockResolvedValue([]);
  createGrant.mockReset().mockResolvedValue({
    signAndSend: vi.fn().mockResolvedValue({
      sendTransactionResponse: { hash: "abc123" },
    }),
  });
  escrowClient.mockReset().mockResolvedValue({ create_grant: createGrant });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CreateGrantForm validation", () => {
  async function renderForm() {
    const utils = render(<CreateGrantForm />);
    await waitFor(() =>
      expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(SCHOOL),
    );
    return utils;
  }

  it("submits a valid grant with exact smallest-unit amounts", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "50", terms: "3" });
    fireEvent.submit(container.querySelector("form")!);

    // Submitting now opens a confirmation dialog; confirm it to run the tx.
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(createGrant).toHaveBeenCalledOnce());
    expect(createGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        sponsor: SPONSOR,
        beneficiary: STUDENT,
        institution: SCHOOL,
        term_amount: BigInt(500_000_000),
        terms_total: 3,
      }),
    );
  });

  it("blocks a zero amount before calling the contract", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "0", terms: "3" });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() =>
      expect(screen.getByText(/Amount must be greater than zero/i)).toBeTruthy(),
    );
    expect(escrowClient).not.toHaveBeenCalled();
  });

  it("strips the sign from a negative amount on input, so no negative reaches the contract", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "-10", terms: "3" });
    const amount = container.querySelector(
      'input[inputmode="decimal"]',
    ) as HTMLInputElement;
    // The input is sanitized as it is typed, so the minus never survives.
    expect(amount.value).toBe("10");
  });

  it("blocks zero and negative term counts", async () => {
    const { container } = await renderForm();
    fillForm(container, { beneficiary: STUDENT, amount: "50", terms: "0" });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() =>
      expect(screen.getByText(/Number of terms must be at least 1/i)).toBeTruthy(),
    );

    const terms = container.querySelector(
      'input[inputmode="numeric"]',
    ) as HTMLInputElement;
    fillForm(container, { terms: "-2" });
    // A negative term count is sanitized to its digits on input.
    expect(terms.value).toBe("2");
    expect(escrowClient).not.toHaveBeenCalled();
  });

  it("sanitizes an over-long or special-character beneficiary on input", async () => {
    const { container } = await renderForm();
    const field = screen.getByPlaceholderText("G…") as HTMLInputElement;

    fillForm(container, {
      beneficiary: `${STUDENT}<script>alert(1)</script>`,
      amount: "50",
      terms: "3",
    });
    // The field caps at 56 chars, so the injected markup is dropped.
    expect(field.value).toBe(STUDENT);
    expect(field.value).not.toContain("<");

    fillForm(container, { beneficiary: "G" + "A".repeat(5000) });
    expect(field.value.length).toBe(56);
  });

  it("caps an amount at the token's decimal precision on input", async () => {
    const { container } = await renderForm();
    fillForm(container, {
      beneficiary: STUDENT,
      amount: "1.12345678",
      terms: "3",
    });
    const amount = container.querySelector(
      'input[inputmode="decimal"]',
    ) as HTMLInputElement;
    // XLM carries 7 decimals, so the eighth place is trimmed as it is typed.
    expect(amount.value).toBe("1.1234567");
  });
});
