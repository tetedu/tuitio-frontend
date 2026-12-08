import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { api, ApiError, parseTimeoutMs, DEFAULT_TIMEOUT_MS } from "./api";

/** Installs a fetch stub that resolves with `body` and returns the spy. */
function mockFetch(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const spy = vi.fn().mockResolvedValue({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  });
  vi.stubGlobal("fetch", spy);
  return spy;
}

/** The path requested, with the base URL stripped. */
function requestedPath(spy: ReturnType<typeof vi.fn>): string {
  return String(spy.mock.calls[0][0]);
}

beforeEach(() => {
  // These tests exercise the server-side branch, which reads the backend URL
  // from the environment. Pin it so assertions do not depend on a developer's
  // local .env.
  vi.stubEnv("API_URL", "http://backend.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("request handling", () => {
  it("returns the decoded body on success", async () => {
    const stats = { institutions_total: 3, grants_active: 2 };
    mockFetch(stats);
    await expect(api.stats()).resolves.toEqual(stats);
  });

  it("bounds the server render with an abort signal so a cold backend cannot hang it", async () => {
    // A server-side fetch with no timeout blocks the render until the hosting
    // platform kills it with a 504. The signal lets it fail fast into the
    // caller's `.catch()` fallback instead.
    const spy = mockFetch({});
    await api.stats();
    expect(spy.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it("does not attach a timeout signal in the browser", async () => {
    // In the browser the call is same-origin through the proxy, which carries
    // its own timeout; a client-side abort here would only break polling.
    vi.stubGlobal("window", {});
    const spy = mockFetch({});
    await api.stats();
    expect(spy.mock.calls[0][1].signal).toBeUndefined();
  });

  it("asks for a fresh response rather than a cached one", async () => {
    // These endpoints back a UI that polls after every transaction, so a
    // cached response would show a user their own write as not having landed.
    const spy = mockFetch([]);
    await api.institutions();
    expect(spy.mock.calls[0][1]).toMatchObject({ cache: "no-store" });
  });

  it("throws on a non-2xx response, naming the path and status", async () => {
    mockFetch(null, { ok: false, status: 503 });
    await expect(api.stats()).rejects.toThrow("API /api/stats: 503");
  });

  it("throws on a 404 rather than resolving undefined", async () => {
    // A missing grant must not reach a component as an empty object.
    mockFetch(null, { ok: false, status: 404 });
    await expect(api.grant(7)).rejects.toThrow("API /api/grants/7: 404");
  });

  it("throws an ApiError carrying the HTTP status", async () => {
    // The grant page relies on the status to tell a genuine 404 (render the
    // not-found page) from a transient backend failure (rethrow and recover on
    // refresh); a bare Error would collapse both into a permanent 404.
    mockFetch(null, { ok: false, status: 404 });
    const notFound = await api.grant(7).catch((e) => e);
    expect(notFound).toBeInstanceOf(ApiError);
    expect(notFound.status).toBe(404);

    mockFetch(null, { ok: false, status: 503 });
    const down = await api.stats().catch((e) => e);
    expect(down).toBeInstanceOf(ApiError);
    expect(down.status).toBe(503);
  });

  it("propagates a network failure", async () => {
    const spy = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", spy);
    await expect(api.stats()).rejects.toThrow("fetch failed");
  });

  it("propagates a malformed body", async () => {
    // A 200 carrying HTML — what a proxy error page looks like — must fail
    // loudly rather than yield a half-built object.
    const spy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      },
    });
    vi.stubGlobal("fetch", spy);
    await expect(api.stats()).rejects.toThrow("Unexpected token <");
  });
});

describe("pagination envelope", () => {
  it("unwraps the {items, next_cursor} envelope to the items array", async () => {
    // The backend wraps list results in a pagination envelope; the consuming
    // components call .map/.filter/.length, so the client must hand them the
    // array, not the envelope object.
    const grants = [{ grant_id: 0 }, { grant_id: 1 }];
    mockFetch({ items: grants, next_cursor: "abc" });
    await expect(api.grants()).resolves.toEqual(grants);
  });

  it("unwraps the envelope for institutions and activity too", async () => {
    mockFetch({ items: [{ address: "GSCHOOL" }], next_cursor: null });
    await expect(api.institutions()).resolves.toEqual([{ address: "GSCHOOL" }]);

    vi.unstubAllGlobals();
    mockFetch({ items: [{ event: "term_released" }], next_cursor: null });
    await expect(api.activity()).resolves.toEqual([{ event: "term_released" }]);
  });

  it("still accepts a bare array for backward compatibility", async () => {
    // A fixture or an older backend build may return a plain array; the client
    // must not choke on that.
    const grants = [{ grant_id: 7 }];
    mockFetch(grants);
    await expect(api.grants()).resolves.toEqual(grants);
  });

  it("degrades an unrecognised list shape to an empty array", async () => {
    // A malformed success body must not hand a component a non-iterable object
    // that throws on .map; an empty list renders the page's empty state.
    mockFetch({ unexpected: true });
    await expect(api.grants()).resolves.toEqual([]);
  });
});

describe("base URL selection", () => {
  it("uses the configured backend URL on the server", async () => {
    const spy = mockFetch({});
    await api.stats();
    expect(requestedPath(spy)).toBe("http://backend.test/api/stats");
  });

  it("falls back to the public URL when API_URL is absent", async () => {
    vi.stubEnv("API_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://public.test");
    const spy = mockFetch({});
    await api.stats();
    expect(requestedPath(spy)).toBe("http://public.test/api/stats");
  });

  it("falls back to localhost when neither URL is configured", async () => {
    vi.stubEnv("API_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_API_URL", undefined);
    const spy = mockFetch({});
    await api.stats();
    expect(requestedPath(spy)).toBe("http://127.0.0.1:8080/api/stats");
  });

  it("treats an empty API_URL as unset and falls back to NEXT_PUBLIC_API_URL", async () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://public.test");
    const spy = mockFetch({});
    await api.stats();
    expect(requestedPath(spy)).toBe("http://public.test/api/stats");
  });

  it("falls back to localhost when both API_URL and NEXT_PUBLIC_API_URL are empty strings", async () => {
    vi.stubEnv("API_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "   ");
    const spy = mockFetch({});
    await api.stats();
    expect(requestedPath(spy)).toBe("http://127.0.0.1:8080/api/stats");
  });

  it("uses a same-origin relative path in the browser", async () => {
    // In the browser the request goes through the app/api/[...path] proxy, so
    // it must stay relative regardless of what the server-side env says.
    vi.stubGlobal("window", {});
    const spy = mockFetch({});
    await api.stats();
    expect(requestedPath(spy)).toBe("/api/stats");
  });
});

describe("timeout parsing", () => {
  it("defaults when the value is unset, empty or whitespace", () => {
    expect(parseTimeoutMs(undefined)).toBe(DEFAULT_TIMEOUT_MS);
    expect(parseTimeoutMs("")).toBe(DEFAULT_TIMEOUT_MS);
    expect(parseTimeoutMs("   ")).toBe(DEFAULT_TIMEOUT_MS);
  });

  it("honours a positive override", () => {
    expect(parseTimeoutMs("2500")).toBe(2500);
    expect(parseTimeoutMs("  15000 ")).toBe(15000);
  });

  it("rejects non-positive and non-numeric values", () => {
    // A misconfigured 0, negative or garbage value must not disable the bound.
    expect(parseTimeoutMs("0")).toBe(DEFAULT_TIMEOUT_MS);
    expect(parseTimeoutMs("-1")).toBe(DEFAULT_TIMEOUT_MS);
    expect(parseTimeoutMs("abc")).toBe(DEFAULT_TIMEOUT_MS);
  });
});

describe("path and query construction", () => {
  it("omits the query string entirely when no filters are given", async () => {
    const spy = mockFetch([]);
    await api.grants();
    expect(requestedPath(spy)).toBe("http://backend.test/api/grants");
  });

  it("sends only the filters that have values", async () => {
    const spy = mockFetch([]);
    await api.grants({ sponsor: "GSPONSOR", institution: "", status: "active" });
    const url = new URL(requestedPath(spy));
    expect(url.pathname).toBe("/api/grants");
    expect(url.searchParams.get("sponsor")).toBe("GSPONSOR");
    expect(url.searchParams.get("status")).toBe("active");
    // An empty filter must be dropped, not sent as institution= — the API
    // treats an empty value as "no filter", but only if it is absent.
    expect(url.searchParams.has("institution")).toBe(false);
  });

  it("drops a filter object whose every value is empty", async () => {
    const spy = mockFetch([]);
    await api.grants({ sponsor: "", institution: "", status: "" });
    expect(requestedPath(spy)).toBe("http://backend.test/api/grants");
  });

  it("builds the nested terms path", async () => {
    const spy = mockFetch([]);
    await api.terms(42);
    expect(requestedPath(spy)).toBe("http://backend.test/api/grants/42/terms");
  });

  it("defaults the activity limit and allows overriding it", async () => {
    let spy = mockFetch([]);
    await api.activity();
    expect(requestedPath(spy)).toContain("/api/activity?limit=20");

    vi.unstubAllGlobals();
    spy = mockFetch([]);
    await api.activity(5);
    expect(requestedPath(spy)).toContain("/api/activity?limit=5");
  });

  it("interpolates an institution address into the path", async () => {
    const spy = mockFetch({});
    await api.institution("GSCHOOL");
    expect(requestedPath(spy)).toBe("http://backend.test/api/institutions/GSCHOOL");
  });

  it("requests the settlement queue and unwraps its items, optionally with as_of", async () => {
    let spy = mockFetch({ items: [{ grant_id: 3 }], as_of: 1_700_000_000 });
    await expect(api.dueGrants()).resolves.toEqual([{ grant_id: 3 }]);
    expect(requestedPath(spy)).toBe("http://backend.test/api/grants/due");

    vi.unstubAllGlobals();
    spy = mockFetch({ items: [], as_of: 42 });
    await api.dueGrants(42);
    expect(requestedPath(spy)).toBe("http://backend.test/api/grants/due?as_of=42");
  });
});
