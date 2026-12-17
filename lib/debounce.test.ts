import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { debounce } from "./debounce";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("debounce", () => {
  it("collapses a burst of calls into a single trailing invocation", () => {
    const fn = vi.fn();
    const d = debounce(fn, 200);

    d("a");
    d("b");
    d("c");
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith("c"); // the last args win
  });

  it("restarts the wait each time it is called", () => {
    const fn = vi.fn();
    const d = debounce(fn, 200);

    d("x");
    vi.advanceTimersByTime(150);
    d("y"); // resets the 200ms window
    vi.advanceTimersByTime(150);
    expect(fn).not.toHaveBeenCalled(); // 300ms elapsed but only 150 since last call

    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith("y");
  });

  it("fires again for a call made after the previous one settled", () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);

    d("first");
    vi.advanceTimersByTime(100);
    d("second");
    vi.advanceTimersByTime(100);

    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenNthCalledWith(1, "first");
    expect(fn).toHaveBeenNthCalledWith(2, "second");
  });

  it("cancel() drops a pending call", () => {
    const fn = vi.fn();
    const d = debounce(fn, 200);

    d("dropped");
    d.cancel();
    vi.advanceTimersByTime(500);
    expect(fn).not.toHaveBeenCalled();
  });

  it("flush() runs a pending call immediately", () => {
    const fn = vi.fn();
    const d = debounce(fn, 200);

    d("now");
    d.flush();
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith("now");

    // And flushing with nothing pending is a no-op.
    d.flush();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
