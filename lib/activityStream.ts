// Pure helpers for the live activity stream (#61): reconnect backoff, event
// parsing, and de-duplicating merge of streamed rows into the list. The
// EventSource wiring lives in the useActivityStream hook; everything that can
// be reasoned about without a live connection is here and unit-tested.

import type { Activity } from "./api";
import { backoffDelay, withJitter, type BackoffOptions } from "./backoff";

/** Same-origin SSE endpoint, proxied to the backend's activity stream. */
export const ACTIVITY_STREAM_PATH = "/api/stream/activity";

/** Cap on how many activity rows the live feed keeps in memory. */
export const MAX_ACTIVITY_ITEMS = 50;

/** Reconnect backoff: start at 1s, double, cap at 30s. */
export const ACTIVITY_RECONNECT_BACKOFF: BackoffOptions = {
  baseMs: 1_000,
  factor: 2,
  maxMs: 30_000,
};

/** Stable identity of an activity row, so an event re-delivered after a
 * reconnect is not shown twice. */
export function activityKey(a: Activity): string {
  return `${a.ledger}-${a.tx_hash}-${a.event}`;
}

/**
 * Merge streamed activities into the existing list: de-duplicated by key,
 * ordered newest-first by ledger, and capped at `max`. Returning a capped,
 * de-duplicated list keeps the feed bounded no matter how long the stream runs
 * or how many times it reconnects and replays.
 */
export function mergeActivities(
  existing: Activity[],
  incoming: Activity[],
  max = MAX_ACTIVITY_ITEMS,
): Activity[] {
  const seen = new Set<string>();
  const out: Activity[] = [];
  for (const a of [...incoming, ...existing]) {
    const key = activityKey(a);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  out.sort((x, y) => y.ledger - x.ledger);
  return out.slice(0, max);
}

/** Parse one SSE message payload into an Activity, or null if it is malformed
 * — a stream must never crash the feed on a bad frame. */
export function parseActivityEvent(data: string): Activity | null {
  try {
    const obj: unknown = JSON.parse(data);
    if (
      obj !== null &&
      typeof obj === "object" &&
      typeof (obj as Activity).ledger === "number" &&
      typeof (obj as Activity).tx_hash === "string" &&
      typeof (obj as Activity).event === "string"
    ) {
      return obj as Activity;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Delay before reconnect attempt `attempt` (1-based) after the stream drops,
 * with equal jitter so many clients do not reconnect in lockstep. `random` is
 * injectable so tests stay deterministic.
 */
export function reconnectDelay(
  attempt: number,
  random: () => number = Math.random,
  opts: BackoffOptions = ACTIVITY_RECONNECT_BACKOFF,
): number {
  return withJitter(backoffDelay(attempt, opts), random);
}
