import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SESSION_TIMEOUT_MS,
  __resetSessionForTests,
  endSession,
  isSessionActive,
  isSessionExpired,
  lastActivityAtMs,
  parseSessionTimeoutMs,
  startSession,
  touchSession,
} from "./session";

afterEach(() => {
  __resetSessionForTests();
});

describe("session timeout helpers", () => {
  it("parses the timeout with a safe fallback", () => {
    expect(parseSessionTimeoutMs(undefined)).toBe(DEFAULT_SESSION_TIMEOUT_MS);
    expect(parseSessionTimeoutMs("  ")).toBe(DEFAULT_SESSION_TIMEOUT_MS);
    expect(parseSessionTimeoutMs("60000")).toBe(60000);
    expect(parseSessionTimeoutMs("0")).toBe(DEFAULT_SESSION_TIMEOUT_MS);
    expect(parseSessionTimeoutMs("-5")).toBe(DEFAULT_SESSION_TIMEOUT_MS);
    expect(parseSessionTimeoutMs("abc")).toBe(DEFAULT_SESSION_TIMEOUT_MS);
  });

  it("detects expiry at and after the timeout boundary", () => {
    expect(isSessionExpired(0, 999, 1000)).toBe(false);
    expect(isSessionExpired(0, 1000, 1000)).toBe(true);
    expect(isSessionExpired(0, 1500, 1000)).toBe(true);
    expect(isSessionExpired(Number.NaN, 1000, 1000)).toBe(true);
  });

  it("tracks activity and clears expired or disconnected sessions", () => {
    startSession("GADDRESS", 1000);
    expect(isSessionActive("GADDRESS", 1500, 1000)).toBe(true);

    touchSession(2000);
    expect(lastActivityAtMs()).toBe(2000);
    expect(isSessionActive("GADDRESS", 2500, 1000)).toBe(true);

    // Different address cannot reuse the session.
    expect(isSessionActive("GOTHER", 2500, 1000)).toBe(false);

    // Expiry ends the session so it cannot be reused later.
    expect(isSessionActive("GADDRESS", 4000, 1000)).toBe(false);
    expect(isSessionActive("GADDRESS", 4000, 1000)).toBe(false);
    expect(lastActivityAtMs()).toBe(0);

    startSession("GADDRESS", 1000);
    endSession();
    expect(isSessionActive("GADDRESS", 1001, 1000)).toBe(false);
  });
});
