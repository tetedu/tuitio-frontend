// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError, api, type Grant } from "@/lib/api";
import { env } from "@/lib/env";
import { messageSigningText } from "@/lib/messages";

const wallet = vi.hoisted(() => ({ address: null as string | null, sign: vi.fn() }));
vi.mock("./WalletProvider", () => ({
  useWallet: () => ({ address: wallet.address }),
  signTextWithFreighter: wallet.sign,
}));

import { GrantMessages } from "./GrantMessages";

const grant: Grant = {
  grant_id: 7,
  sponsor: "GSPONSOR",
  beneficiary: "GSTUDENT",
  institution: "GSCHOOL",
  token: "CTOKEN",
  term_amount: 1,
  terms_total: 2,
  next_term: 0,
  status: "active",
  created_at: 0,
  locked_amount: 2,
};
const message = (id: number, sender: string, body: string) => ({
  id,
  grant_id: 7,
  sender,
  term_index: null,
  body,
  sent_at: id,
});

let list: MockInstance<typeof api.messages>;
let post: MockInstance<typeof api.sendMessage>;

beforeEach(() => {
  wallet.address = "GSPONSOR";
  wallet.sign.mockReset().mockResolvedValue("c2ln");
  list = vi.spyOn(api, "messages").mockResolvedValue([]);
  post = vi.spyOn(api, "sendMessage").mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function write(body: string) {
  await screen.findByText(/No messages yet/);
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: body } });
  fireEvent.click(screen.getByRole("button", { name: "Sign and send" }));
}

describe("GrantMessages (#112)", () => {
  it.each([
    [null, /Connect the sponsor or institution wallet/],
    ["GSTRANGER", /Only this grant's sponsor and institution/],
  ])("does not load the thread for wallet %s", (address, text) => {
    wallet.address = address;
    render(<GrantMessages grant={grant} />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(list).not.toHaveBeenCalled();
  });

  it("shows the thread oldest first with each author's role", async () => {
    list.mockResolvedValue([message(2, "GSCHOOL", "Reply"), message(1, "GSPONSOR", "Question")]);
    render(<GrantMessages grant={grant} />);
    await screen.findByText("Reply");
    const text = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(text[0]).toMatch(/^Sponsor \(you\).*Question$/);
    expect(text[1]).toMatch(/^Institution.*Reply$/);
  });

  it("signs, sends and reloads a message about a term", async () => {
    render(<GrantMessages grant={grant} />);
    fireEvent.change(screen.getByLabelText("What the message is about"), {
      target: { value: "1" },
    });
    await write("  Need a transcript  ");

    await waitFor(() => expect(post).toHaveBeenCalledOnce());
    const { signature, ...draft } = post.mock.calls[0][0];
    expect(draft).toMatchObject({
      grant_id: 7,
      sender: "GSPONSOR",
      term_index: 1,
      body: "Need a transcript",
    });
    expect(signature).toBe("c2ln");
    expect(wallet.sign.mock.calls[0][0]).toBe(messageSigningText(draft, env.networkPassphrase));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("");
  });

  it("keeps the draft and sends nothing when signing is declined", async () => {
    wallet.sign.mockRejectedValue(new Error("Freighter declined to sign the message"));
    render(<GrantMessages grant={grant} />);
    await write("Hello");
    expect((await screen.findByRole("alert")).textContent).toMatch(/declined/);
    expect(post).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello");
  });

  it("keeps the draft and reloads the thread when the backend does not confirm", async () => {
    post.mockRejectedValue(new ApiError(502, "/x"));
    render(<GrantMessages grant={grant} />);
    await write("Hello");
    expect((await screen.findByRole("alert")).textContent).toMatch(/Check the thread/);
    expect(list).toHaveBeenCalledTimes(2);
    expect((screen.getByLabelText("Message") as HTMLTextAreaElement).value).toBe("Hello");
  });

  it("explains a backend without messaging instead of offering a form", async () => {
    list.mockRejectedValue(new ApiError(404, "/x"));
    render(<GrantMessages grant={grant} />);
    expect(await screen.findByText(/not available on this backend/)).toBeTruthy();
    expect(screen.queryByLabelText("Message")).toBeNull();
  });

  it("reports a failed load and keeps the form", async () => {
    list.mockRejectedValue(new ApiError(502, "/x"));
    render(<GrantMessages grant={grant} />);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Could not load/);
    expect(screen.getByLabelText("Message")).toBeTruthy();
  });
});
