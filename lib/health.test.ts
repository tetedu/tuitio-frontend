import { describe, it, expect, vi } from "vitest";
import { probeBackend } from "./health";

describe("probeBackend", () => {
  it("is reachable on a 2xx response", async () => {
    const spy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    await expect(probeBackend("/api/stats", spy)).resolves.toBe(true);
  });

  it("is unreachable on an error status (a cold backend proxies as 502)", async () => {
    const spy = vi.fn().mockResolvedValue({ ok: false, status: 502 });
    await expect(probeBackend("/api/stats", spy)).resolves.toBe(false);
  });

  it("is unreachable when the request throws (network failure or timeout)", async () => {
    const spy = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(probeBackend("/api/stats", spy)).resolves.toBe(false);
  });

  it("probes the given path without caching", async () => {
    const spy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    await probeBackend("/api/stats", spy);
    expect(spy).toHaveBeenCalledWith("/api/stats", { cache: "no-store" });
  });

  it("defaults to the stats endpoint", async () => {
    const spy = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    await probeBackend(undefined, spy);
    expect(spy.mock.calls[0][0]).toBe("/api/stats");
  });
});
