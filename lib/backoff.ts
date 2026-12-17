// Bounded exponential backoff, shared by the client API retry wrapper (#59),
// the transaction confirmation poller (#60), and the activity-stream reconnect
// loop (#61). The delay math is pure and deterministic — the delay for an
// attempt is a function of the attempt number and the options alone — so it is
// unit-tested without timers, and the one timer-driven helper (`retry`) takes
// an injectable `sleep` so it can be tested without real time passing.

export interface BackoffOptions {
  /** Delay before the first retry, in milliseconds. */
  baseMs?: number;
  /** Upper bound on any single delay, in milliseconds. */
  maxMs?: number;
  /** Multiplier applied per attempt (2 doubles the delay each time). */
  factor?: number;
}

export const DEFAULT_BACKOFF: Required<BackoffOptions> = {
  baseMs: 300,
  maxMs: 5_000,
  factor: 2,
};

/**
 * Delay in milliseconds before retry `attempt`, where attempt 1 is the first
 * retry (run after the initial try failed). The delay grows geometrically from
 * `baseMs` by `factor`, capped at `maxMs`. Attempts below 1 are clamped to 1.
 */
export function backoffDelay(attempt: number, opts: BackoffOptions = {}): number {
  const { baseMs, maxMs, factor } = { ...DEFAULT_BACKOFF, ...opts };
  const n = Math.max(1, Math.floor(attempt));
  const raw = baseMs * Math.pow(factor, n - 1);
  return Math.min(raw, maxMs);
}

/** The full schedule of delays for `retries` retries, each capped at `maxMs`. */
export function backoffSchedule(retries: number, opts: BackoffOptions = {}): number[] {
  const out: number[] = [];
  for (let i = 1; i <= Math.max(0, Math.floor(retries)); i++) {
    out.push(backoffDelay(i, opts));
  }
  return out;
}

/**
 * Equal-jitter variant of a delay: half the delay plus a random amount up to
 * the other half, so retries from many clients spread out instead of stampeding
 * the backend in lockstep. `random` is injectable so tests stay deterministic.
 */
export function withJitter(delay: number, random: () => number = Math.random): number {
  const half = delay / 2;
  return Math.floor(half + random() * half);
}

export interface RetryOptions extends BackoffOptions {
  /** How many times to retry after the first attempt. Default 3. */
  retries?: number;
  /** Whether a given error is worth retrying. Default: always. */
  shouldRetry?: (error: unknown) => boolean;
  /** Observes each scheduled retry, for logging or tests. */
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  /** Sleep implementation; injectable so tests need no real time. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Runs `fn`, retrying transient failures with bounded exponential backoff.
 * Rethrows the last error once the retries are exhausted or `shouldRetry`
 * returns false, so a permanent failure surfaces immediately and unchanged.
 */
export async function retry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const retries = Math.max(0, Math.floor(opts.retries ?? 3));
  const shouldRetry = opts.shouldRetry ?? (() => true);
  const sleep = opts.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === retries || !shouldRetry(error)) throw error;
      const delay = backoffDelay(attempt + 1, opts);
      opts.onRetry?.(attempt + 1, delay, error);
      await sleep(delay);
    }
  }
  throw lastError;
}
