import { describe, it, expect } from "vitest";
import {
  nextTxPhase,
  isTerminalPhase,
  txPollDelay,
  phaseMessage,
  TX_CONFIRM_DEADLINE_MS,
} from "./txStatus";

describe("nextTxPhase", () => {
  it("is indexed as soon as the probe confirms, even before the deadline", () => {
    expect(nextTxPhase(true, 1_000, 45_000)).toBe("indexed");
  });

  it("stays pending while unconfirmed and inside the deadline", () => {
    expect(nextTxPhase(false, 0, 45_000)).toBe("pending");
    expect(nextTxPhase(false, 44_999, 45_000)).toBe("pending");
  });

  it("times out once the deadline is reached without confirmation", () => {
    expect(nextTxPhase(false, 45_000, 45_000)).toBe("timeout");
    expect(nextTxPhase(false, 60_000, 45_000)).toBe("timeout");
  });

  it("prefers confirmation over the deadline (a late confirm still indexes)", () => {
    expect(nextTxPhase(true, 90_000, 45_000)).toBe("indexed");
  });
});

describe("isTerminalPhase", () => {
  it("treats indexed and timeout as terminal and pending as not", () => {
    expect(isTerminalPhase("indexed")).toBe(true);
    expect(isTerminalPhase("timeout")).toBe(true);
    expect(isTerminalPhase("pending")).toBe(false);
  });
});

describe("txPollDelay", () => {
  it("backs off from ~2s and caps at 8s", () => {
    expect(txPollDelay(1)).toBe(2_000);
    expect(txPollDelay(2)).toBe(3_000);
    expect(txPollDelay(3)).toBe(4_500);
    expect(txPollDelay(10)).toBe(8_000); // capped
  });
});

describe("phaseMessage", () => {
  it("has a message for every phase and a sane default deadline", () => {
    expect(phaseMessage("pending")).toMatch(/waiting for the indexer/i);
    expect(phaseMessage("indexed")).toMatch(/confirmed/i);
    expect(phaseMessage("timeout")).toMatch(/on chain regardless/i);
    expect(TX_CONFIRM_DEADLINE_MS).toBeGreaterThan(0);
  });
});
