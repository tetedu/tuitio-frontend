// Pure command palette indexing and fuzzy search (#161). Kept free of React
// so ranking rules can be unit-tested; the client component only handles
// keyboard interaction, data loading and navigation.

import type { Grant, Institution } from "./api";
import { GRANT_STATUS_LABEL, shortAddress } from "./format";

export type CommandGroup = "Pages" | "Actions" | "Grants" | "Institutions";

export interface CommandEntry {
  id: string;
  label: string;
  group: CommandGroup;
  description?: string;
  keywords?: string;
  href?: string;
  actionId?: string;
}

export const PAGE_COMMANDS: CommandEntry[] = [
  {
    id: "page:dashboard",
    label: "Dashboard",
    group: "Pages",
    description: "Protocol stats, grants and recent activity",
    href: "/",
    keywords: "home overview landing",
  },
  {
    id: "page:institutions",
    label: "Institutions",
    group: "Pages",
    description: "Registered schools and verification status",
    href: "/institutions",
    keywords: "schools registry verified",
  },
  {
    id: "page:fund",
    label: "Fund a grant",
    group: "Pages",
    description: "Create a tuition escrow grant",
    href: "/sponsor",
    keywords: "sponsor create new",
  },
  {
    id: "page:portfolio",
    label: "My grants",
    group: "Pages",
    description: "Grants you have funded",
    href: "/portfolio",
    keywords: "portfolio sponsor",
  },
  {
    id: "page:institution",
    label: "Institution dashboard",
    group: "Pages",
    description: "Grants naming your institution and attestations",
    href: "/institution",
    keywords: "school attest",
  },
  {
    id: "page:admin",
    label: "Dispute resolution",
    group: "Pages",
    description: "Resolve disputed terms",
    href: "/admin",
    keywords: "admin disputes resolve",
  },
];

export const ACTION_COMMANDS: CommandEntry[] = [
  {
    id: "action:connect-wallet",
    label: "Connect wallet",
    group: "Actions",
    description: "Connect Freighter to act on grants",
    actionId: "connect-wallet",
    keywords: "freighter wallet login",
  },
  {
    id: "action:copy-link",
    label: "Copy link to this page",
    group: "Actions",
    description: "Share the current URL",
    actionId: "copy-link",
    keywords: "share clipboard url",
  },
  {
    id: "action:refresh",
    label: "Refresh data",
    group: "Actions",
    description: "Reload the current page data",
    actionId: "refresh",
    keywords: "reload update",
  },
];

const GROUP_ORDER: Record<CommandGroup, number> = {
  Pages: 0,
  Grants: 1,
  Institutions: 2,
  Actions: 3,
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Scores how well `query` fuzzily matches `candidate`.
 *
 * - Exact and contiguous substring matches score highest, with a bonus for
 *   matches at a word boundary.
 * - Otherwise the query characters must appear in order (a subsequence), with
 *   consecutive matches and boundary hits preferred.
 * - Returns `null` when the query cannot be matched at all.
 */
export function fuzzyScore(query: string, candidate: string): number | null {
  const q = normalize(query);
  const c = normalize(candidate);
  if (!q) return 0;
  if (!c) return null;

  if (c === q) return 1000;

  const index = c.indexOf(q);
  if (index !== -1) {
    const boundary =
      index === 0 || /[\s#/_-]/.test(c[index - 1]) ? 120 : 0;
    return 800 + boundary - index * 2 - (c.length - q.length) * 0.1;
  }

  let queryIndex = 0;
  let score = 0;
  let streak = 0;
  let lastMatch = -1;

  for (let i = 0; i < c.length && queryIndex < q.length; i++) {
    if (c[i] !== q[queryIndex]) continue;
    if (i === lastMatch + 1) {
      streak += 1;
      score += 12 + streak * 4;
    } else {
      streak = 1;
      score += 4;
    }
    if (i === 0 || /[\s#/_-]/.test(c[i - 1])) score += 8;
    lastMatch = i;
    queryIndex += 1;
  }

  if (queryIndex < q.length) return null;
  return Math.max(1, score - lastMatch * 0.2 - c.length * 0.05);
}

/** Match a query against an entry's label, keywords and description. Every
 * whitespace-separated token must match at least one field. */
export function commandScore(query: string, entry: CommandEntry): number | null {
  const q = normalize(query);
  if (!q) return 0;

  const fields = [entry.label, entry.keywords, entry.description].filter(
    (field): field is string => Boolean(field),
  );
  const tokens = q.split(/\s+/).filter(Boolean);
  let total = 0;

  for (const token of tokens) {
    let best: number | null = null;
    for (const field of fields) {
      const score = fuzzyScore(token, field);
      if (score !== null && (best === null || score > best)) best = score;
    }
    if (best === null) return null;
    total += best;
  }

  return total;
}

export function filterCommands(entries: CommandEntry[], query: string): CommandEntry[] {
  const q = normalize(query);
  if (!q) return entries;

  return entries
    .map((entry, index) => ({ entry, index, score: commandScore(q, entry) }))
    .filter(
      (item): item is { entry: CommandEntry; index: number; score: number } =>
        item.score !== null,
    )
    .sort(
      (a, b) =>
        GROUP_ORDER[a.entry.group] - GROUP_ORDER[b.entry.group] ||
        b.score - a.score ||
        a.index - b.index,
    )
    .map((item) => item.entry);
}

export function grantCommand(grant: Grant): CommandEntry {
  const status = GRANT_STATUS_LABEL[grant.status] ?? grant.status;
  return {
    id: `grant:${grant.grant_id}`,
    label: `Grant #${grant.grant_id}`,
    group: "Grants",
    description: `${status} · ${shortAddress(grant.institution)} · ${grant.next_term}/${grant.terms_total} terms settled`,
    href: `/grants/${grant.grant_id}`,
    keywords: [
      String(grant.grant_id),
      `#${grant.grant_id}`,
      grant.status,
      grant.token,
      grant.sponsor,
      grant.beneficiary,
      grant.institution,
    ].join(" "),
  };
}

export function institutionCommand(institution: Institution): CommandEntry {
  return {
    id: `institution:${institution.address}`,
    label: institution.name,
    group: "Institutions",
    description: `${institution.country} · ${institution.status} · ${shortAddress(institution.address)}`,
    href: `/institutions/${institution.address}`,
    keywords: [
      institution.address,
      institution.country,
      institution.status,
      institution.payout,
    ].join(" "),
  };
}
