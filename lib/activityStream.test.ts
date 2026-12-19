import { describe, it, expect } from "vitest";
import {
  activityKey,
  mergeActivities,
  parseActivityEvent,
  reconnectDelay,
  MAX_ACTIVITY_ITEMS,
} from "./activityStream";
import type { Activity } from "./api";

const act = (over: Partial<Activity> = {}): Activity => ({
  ledger: 1,
  tx_hash: "abc",
  contract: "C...",
  event: "term_released",
  payload: {},
  seen_at: "2026-01-01T00:00:00Z",
  ...over,
});

describe("activityKey", () => {
  it("combines ledger, tx hash and event", () => {
    expect(activityKey(act({ ledger: 7, tx_hash: "h", event: "grant_created" }))).toBe(
      "7-h-grant_created",
    );
  });
});

describe("mergeActivities", () => {
  it("prepends new events, newest (highest ledger) first", () => {
    const existing = [act({ ledger: 2, tx_hash: "a" }), act({ ledger: 1, tx_hash: "b" })];
    const incoming = [act({ ledger: 3, tx_hash: "c" })];
    expect(mergeActivities(existing, incoming).map((a) => a.ledger)).toEqual([3, 2, 1]);
  });

  it("de-duplicates a replayed event by key", () => {
    const existing = [act({ ledger: 2, tx_hash: "a", event: "term_released" })];
    const incoming = [act({ ledger: 2, tx_hash: "a", event: "term_released" })];
    const merged = mergeActivities(existing, incoming);
    expect(merged).toHaveLength(1);
  });

  it("keeps distinct events that share a ledger and tx but differ in event", () => {
    const existing = [act({ ledger: 2, tx_hash: "a", event: "term_attested" })];
    const incoming = [act({ ledger: 2, tx_hash: "a", event: "term_released" })];
    expect(mergeActivities(existing, incoming)).toHaveLength(2);
  });

  it("caps the merged list at the maximum, dropping the oldest", () => {
    const existing = Array.from({ length: MAX_ACTIVITY_ITEMS }, (_, i) =>
      act({ ledger: i + 1, tx_hash: `old-${i}` }),
    );
    const incoming = [act({ ledger: 10_000, tx_hash: "new" })];
    const merged = mergeActivities(existing, incoming);
    expect(merged).toHaveLength(MAX_ACTIVITY_ITEMS);
    expect(merged[0].tx_hash).toBe("new"); // newest kept
    expect(merged.some((a) => a.tx_hash === "old-0")).toBe(false); // oldest dropped
  });
});

describe("parseActivityEvent", () => {
  it("parses a well-formed event", () => {
    const parsed = parseActivityEvent(
      JSON.stringify({
        ledger: 5,
        tx_hash: "h",
        contract: "C",
        event: "term_released",
        payload: {},
        seen_at: "t",
      }),
    );
    expect(parsed?.ledger).toBe(5);
  });

  it("returns null for malformed JSON", () => {
    expect(parseActivityEvent("{ not json")).toBeNull();
  });

  it("returns null when required fields are missing or mistyped", () => {
    expect(
      parseActivityEvent(JSON.stringify({ ledger: "5", tx_hash: "h", event: "x" })),
    ).toBeNull();
    expect(parseActivityEvent(JSON.stringify({ tx_hash: "h", event: "x" }))).toBeNull();
    expect(parseActivityEvent(JSON.stringify(null))).toBeNull();
  });
});

describe("reconnectDelay", () => {
  it("backs off with jitter, deterministic for a fixed random, capped at 30s", () => {
    // random=0 yields the low end (delay/2) of each backoff step.
    expect(reconnectDelay(1, () => 0)).toBe(500); // 1000/2
    expect(reconnectDelay(2, () => 0)).toBe(1_000); // 2000/2
    expect(reconnectDelay(3, () => 0)).toBe(2_000); // 4000/2
    // random~1 yields near the full (capped) delay on a late attempt.
    expect(reconnectDelay(20, () => 0.999)).toBeLessThanOrEqual(30_000);
    expect(reconnectDelay(20, () => 0)).toBe(15_000); // 30000/2
  });
});
