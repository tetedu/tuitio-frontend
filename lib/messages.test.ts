import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import {
  isMessagingUnavailable,
  messageSigningText,
  sendErrorMessage,
  sortMessages,
  type GrantMessage,
} from "./messages";

const draft = { grant_id: 7, sender: "GSPONSOR", term_index: 0, body: "Hi\nthere", sent_at: 100 };

describe("messageSigningText", () => {
  it("binds the network, grant, term, time and body", () => {
    expect(messageSigningText(draft, "Test Net")).toBe(
      "Tuitio grant message\nNetwork: Test Net\nGrant: 7\nTerm: 0\nSent at: 100\n\nHi\nthere",
    );
  });

  it("distinguishes the whole grant from term 0", () => {
    expect(messageSigningText({ ...draft, term_index: null }, "Test Net")).toContain("Term: none");
  });
});

describe("sortMessages", () => {
  it("orders oldest first, breaking ties by id, without mutating its input", () => {
    const m = (id: number, sent_at: number): GrantMessage => ({ ...draft, id, sent_at });
    const input = [m(3, 20), m(2, 10), m(1, 10)];
    expect(sortMessages(input).map((x) => x.id)).toEqual([1, 2, 3]);
    expect(input.map((x) => x.id)).toEqual([3, 2, 1]);
  });
});

describe("message errors", () => {
  it.each([404, 405, 501])("treats %i as an unsupported backend", (status) => {
    expect(isMessagingUnavailable(new ApiError(status, "/x"))).toBe(true);
  });

  it("does not treat an outage as unsupported", () => {
    expect(isMessagingUnavailable(new ApiError(502, "/x"))).toBe(false);
    expect(isMessagingUnavailable(new TypeError("network"))).toBe(false);
  });

  it.each([
    [404, /not available/],
    [403, /did not accept this wallet/],
    [429, /Too many/],
    [502, /Check the thread/],
    [400, /rejected/],
  ])("explains a %i", (status, text) => {
    expect(sendErrorMessage(new ApiError(status, "/x"))).toMatch(text);
  });

  it("passes a wallet error through", () => {
    expect(sendErrorMessage(new Error("declined"))).toBe("declined");
  });
});
