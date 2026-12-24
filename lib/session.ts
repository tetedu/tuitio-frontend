// Wallet session timeout and staleness tracking (#134).
//
// The app keeps the connected address only in memory. A session is active
// while the connected address matches and the last user interaction is inside
// the timeout window. Signing helpers check this state before every request,
// so an in-flight handler that captured an old address cannot sign after the
// session has timed out or the wallet has been disconnected.

export const DEFAULT_SESSION_TIMEOUT_MS = 15 * 60 * 1000;

/// Parse NEXT_PUBLIC_SESSION_TIMEOUT_MS, falling back for invalid values.
export function parseSessionTimeoutMs(
  raw: string | undefined,
  fallback = DEFAULT_SESSION_TIMEOUT_MS,
): number {
  const trimmed = raw?.trim();
  if (!trimmed) return fallback;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/// Timeout configured for this build, read at call time so tests can override.
export function getSessionTimeoutMs(): number {
  return parseSessionTimeoutMs(process.env.NEXT_PUBLIC_SESSION_TIMEOUT_MS);
}

/// True once `timeoutMs` has elapsed since the last recorded activity.
export function isSessionExpired(
  lastActivityMs: number,
  nowMs: number,
  timeoutMs: number,
): boolean {
  if (!Number.isFinite(lastActivityMs) || !Number.isFinite(nowMs)) return true;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) return true;
  return nowMs - lastActivityMs >= timeoutMs;
}

let activeAddress: string | null = null;
let lastActivityAt = 0;

/// Starts (or replaces) the in-memory wallet session for `address`.
export function startSession(address: string, now = Date.now()): void {
  activeAddress = address;
  lastActivityAt = now;
}

/// Records user activity for an active session.
export function touchSession(now = Date.now()): void {
  if (activeAddress) lastActivityAt = now;
}

/// Clears the in-memory session. Called on disconnect and on timeout.
export function endSession(): void {
  activeAddress = null;
  lastActivityAt = 0;
}

/// True only when `address` is the current session and it has not expired.
/// An expired session is ended as a side effect so it cannot be reused.
export function isSessionActive(
  address: string,
  now = Date.now(),
  timeoutMs = getSessionTimeoutMs(),
): boolean {
  if (!activeAddress || activeAddress !== address) return false;
  if (isSessionExpired(lastActivityAt, now, timeoutMs)) {
    endSession();
    return false;
  }
  return true;
}

/// Last recorded activity timestamp for the current session (0 when idle).
export function lastActivityAtMs(): number {
  return lastActivityAt;
}

/// Test-only reset of the module-level session state.
export function __resetSessionForTests(): void {
  endSession();
}
