// Free-text filtering for the grants and institutions search inputs (#62).
// Kept as pure functions so the matching rules are unit-tested directly, with
// the debounce (useDebouncedValue) and the input wiring layered on top in the
// client components.

import type { Grant, Institution } from "./api";

/** Trimmed, lower-cased query for case-insensitive, whitespace-tolerant matching. */
export function normalizeQuery(q: string): string {
  return q.trim().toLowerCase();
}

/** Matches an institution against a free-text query over its name, country,
 * address, payout and status. An empty query matches everything. */
export function institutionMatches(i: Institution, query: string): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  return [i.name, i.country, i.address, i.payout, i.status]
    .filter(Boolean)
    .some((field) => field.toLowerCase().includes(q));
}

export function filterInstitutions(items: Institution[], query: string): Institution[] {
  if (!normalizeQuery(query)) return items;
  return items.filter((i) => institutionMatches(i, query));
}

/** Matches a grant against a free-text query over its id (bare or `#`-prefixed)
 * and its sponsor, beneficiary, institution, token and status. An empty query
 * matches everything. */
export function grantMatches(g: Grant, query: string): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  return [
    String(g.grant_id),
    `#${g.grant_id}`,
    g.sponsor,
    g.beneficiary,
    g.institution,
    g.token,
    g.status,
  ]
    .filter(Boolean)
    .some((field) => field.toLowerCase().includes(q));
}

export function filterGrants(items: Grant[], query: string): Grant[] {
  if (!normalizeQuery(query)) return items;
  return items.filter((g) => grantMatches(g, query));
}
