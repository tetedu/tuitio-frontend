// Typed client for the tuitio-backend REST API. Used by server components;
// the backend URL is public because every endpoint is read-only.

export interface Institution {
  address: string;
  payout: string;
  name: string;
  country: string;
  status: string;
  registered_at: number;
}

export interface Grant {
  grant_id: number;
  sponsor: string;
  beneficiary: string;
  institution: string;
  token: string;
  term_amount: number;
  terms_total: number;
  next_term: number;
  status: string;
  created_at: number;
  locked_amount: number;
}

export interface Term {
  grant_id: number;
  term_index: number;
  status: string;
  attested_at: number;
  release_after: number;
}

export interface Activity {
  ledger: number;
  tx_hash: string;
  contract: string;
  event: string;
  payload: Record<string, unknown>;
  seen_at: string;
}

/**
 * One entry in the settlement queue: a grant whose current term is releasable
 * now (attested, past its dispute window, at a still-verified institution).
 * Returned by `GET /api/grants/due`, which mirrors the escrow contract's
 * `settleable` view against the indexed read model.
 */
export interface DueTerm {
  grant_id: number;
  term_index: number;
  release_after: number;
  institution: string;
  term_amount: number;
  token: string;
}

export interface Stats {
  institutions_total: number;
  institutions_live: number;
  grants_total: number;
  grants_active: number;
  terms_released: number;
  terms_disputed: number;
  terms_refunded: number;
}

/**
 * The list endpoints (`/api/institutions`, `/api/grants`, `/api/activity`)
 * return a keyset-pagination envelope rather than a bare array. The client
 * unwraps it to `items` for callers that only need the current page.
 */
export interface Page<T> {
  items: T[];
  next_cursor?: string | null;
}

// Server components call the backend directly (same host by default);
// client components use a same-origin relative path, served by the
// app/api/[...path] proxy. This keeps the app working no matter what public
// URL the backend sits behind.
const baseUrl = () =>
  typeof window === "undefined"
    ? (process.env.API_URL?.trim() ||
        process.env.NEXT_PUBLIC_API_URL?.trim() ||
        "http://127.0.0.1:8080")
    : "";

// A server-side render must never hang waiting on the backend. On a free-tier
// host the service spins down when idle, so the first request after a lull
// blocks for the length of a cold start. Without a bound, that blocks the
// server render until the serverless platform kills it with a 504 — the whole
// page fails rather than degrading. A bounded timeout turns the hang into a
// prompt rejection, which every page already absorbs with a `.catch()`
// fallback, so the shell renders its empty state and recovers once the backend
// is warm. Tunable via API_TIMEOUT_MS (milliseconds); kept well under a typical
// 10s function limit by default.
export const DEFAULT_TIMEOUT_MS = 8000;

/** Parse API_TIMEOUT_MS, falling back to the default for anything non-positive. */
export function parseTimeoutMs(raw: string | undefined): number {
  const trimmed = raw?.trim();
  const n = trimmed ? Number(trimmed) : NaN;
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_TIMEOUT_MS;
}

export const serverTimeoutMs = parseTimeoutMs(process.env.API_TIMEOUT_MS);

/**
 * Thrown for a non-2xx API response, carrying the HTTP status so a caller can
 * tell a genuine 404 (the resource does not exist) from a transient failure (a
 * cold or unreachable backend, a 5xx). The distinction matters: a 404 should
 * render a permanent not-found page, but a transient failure must not — the URL
 * is valid and a refresh should recover it once the backend is warm.
 */
export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, path: string) {
    super(`API ${path}: ${status}`);
    this.name = "ApiError";
    this.status = status;
  }
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    cache: "no-store",
    // Only the server render is at risk of a 504; in the browser the request
    // is same-origin through the proxy, which carries its own timeout.
    ...(typeof window === "undefined"
      ? { signal: AbortSignal.timeout(serverTimeoutMs) }
      : {}),
  });
  if (!res.ok) {
    throw new ApiError(res.status, path);
  }
  return res.json() as Promise<T>;
}

function isPage<T>(body: unknown): body is Page<T> {
  return (
    typeof body === "object" &&
    body !== null &&
    Array.isArray((body as { items?: unknown }).items)
  );
}

/**
 * Fetches a list endpoint and returns the current page's items. The backend
 * wraps list results in a `{ items, next_cursor }` envelope; this unwraps it so
 * callers get the plain array they render. A bare array is still accepted so
 * the client keeps working against a fixture or an older backend build that
 * returns one directly, and an unrecognised shape degrades to an empty list
 * rather than handing a component a non-iterable object.
 */
async function getList<T>(path: string): Promise<T[]> {
  const body = await get<T[] | Page<T>>(path);
  if (Array.isArray(body)) return body;
  if (isPage<T>(body)) return body.items;
  return [];
}

export const api = {
  stats: () => get<Stats>("/api/stats"),
  institutions: () => getList<Institution>("/api/institutions"),
  institution: (address: string) => get<Institution>(`/api/institutions/${address}`),
  grants: (filters: { sponsor?: string; institution?: string; status?: string } = {}) => {
    const q = new URLSearchParams(
      Object.entries(filters).filter(([, v]) => v) as [string, string][],
    );
    const suffix = q.size > 0 ? `?${q}` : "";
    return getList<Grant>(`/api/grants${suffix}`);
  },
  grant: (id: number) => get<Grant>(`/api/grants/${id}`),
  terms: (id: number) => get<Term[]>(`/api/grants/${id}/terms`),
  activity: (limit = 20) => getList<Activity>(`/api/activity?limit=${limit}`),
  // The settlement queue. `asOf` (unix seconds) previews what will be due at a
  // future time; omitted, the backend evaluates against now.
  dueGrants: (asOf?: number) =>
    getList<DueTerm>(`/api/grants/due${asOf !== undefined ? `?as_of=${asOf}` : ""}`),
};
