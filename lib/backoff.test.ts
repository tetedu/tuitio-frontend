import { describe, it, expect, vi } from "vitest";
import {
  backoffDelay,
  backoffSchedule,
  withJitter,
  retry,
  DEFAULT_BACKOFF,
} from "./backoff";

describe("backoffDelay", () => {
  it("grows geometrically from the base by the factor", () => {
    const opts = { baseMs: 100, factor: 2, maxMs: 10_000 };
    expect(backoffDelay(1, opts)).toBe(100);
    expect(backoffDelay(2, opts)).toBe(200);
    expect(backoffDelay(3, opts)).toBe(400);
    expect(backoffDelay(4, opts)).toBe(800);
  });

  it("caps every delay at maxMs", () => {
    const opts = { baseMs: 100, factor: 10, maxMs: 500 };
    expect(backoffDelay(1, opts)).toBe(100);
    expect(backoffDelay(2, opts)).toBe(500); // 1000 capped
    expect(backoffDelay(5, opts)).toBe(500);
  });

  it("clamps attempts below 1 to the first delay", () => {
    const opts = { baseMs: 100, factor: 2 };
    expect(backoffDelay(0, opts)).toBe(100);
    expect(backoffDelay(-3, opts)).toBe(100);
  });

  it("uses the documented defaults when given no options", () => {
    expect(backoffDelay(1)).toBe(DEFAULT_BACKOFF.baseMs);
    expect(backoffDelay(2)).toBe(DEFAULT_BACKOFF.baseMs * DEFAULT_BACKOFF.factor);
  });
});

describe("backoffSchedule", () => {
  it("lists one delay per retry", () => {
    expect(backoffSchedule(3, { baseMs: 100, factor: 2, maxMs: 10_000 })).toEqual([
      100, 200, 400,
    ]);
  });

  it("returns an empty schedule for zero or negative retries", () => {
    expect(backoffSchedule(0)).toEqual([]);
    expect(backoffSchedule(-2)).toEqual([]);
  });
});

describe("withJitter", () => {
  it("keeps the jittered delay within [delay/2, delay]", () => {
    expect(withJitter(1000, () => 0)).toBe(500);
    expect(withJitter(1000, () => 0.999)).toBe(999);
    expect(withJitter(1000, () => 0.5)).toBe(750);
  });
});

describe("retry", () => {
  const noSleep = () => Promise.resolve();

  it("returns the first success without retrying", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    await expect(retry(fn, { sleep: noSleep })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries transient failures up to the limit, then succeeds", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("blip"))
      .mockRejectedValueOnce(new Error("blip"))
      .mockResolvedValue("ok");
    await expect(retry(fn, { retries: 3, sleep: noSleep })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("rethrows the last error once retries are exhausted", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("down"));
    await expect(retry(fn, { retries: 2, sleep: noSleep })).rejects.toThrow("down");
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it("does not retry when shouldRetry returns false", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("permanent"));
    await expect(
      retry(fn, { retries: 5, shouldRetry: () => false, sleep: noSleep }),
    ).rejects.toThrow("permanent");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("sleeps for the backoff delay between attempts and reports each retry", async () => {
    const slept: number[] = [];
    const retried: number[] = [];
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error("blip"))
      .mockRejectedValueOnce(new Error("blip"))
      .mockResolvedValue("ok");
    await retry(fn, {
      retries: 3,
      baseMs: 100,
      factor: 2,
      maxMs: 10_000,
      sleep: (ms) => {
        slept.push(ms);
        return Promise.resolve();
      },
      onRetry: (attempt) => retried.push(attempt),
    });
    expect(slept).toEqual([100, 200]);
    expect(retried).toEqual([1, 2]);
  });
});
