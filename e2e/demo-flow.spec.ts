import { test, expect } from "@playwright/test";

// Smoke test of the submission demo flow (#6): dashboard -> grant detail ->
// term states, plus the institutions page. The expectations are discovered from
// the local devstack API rather than hardcoded, so the suite protects the demo
// flow without breaking when testnet addresses or grant ids change.

const API_BASE = (process.env.E2E_API_URL ?? "http://127.0.0.1:8080").replace(/\/$/, "");

interface Stats {
  institutions_total: number;
  institutions_live: number;
  grants_total: number;
  grants_active: number;
  terms_released: number;
  terms_disputed: number;
  terms_refunded: number;
}

interface Grant {
  grant_id: number;
  sponsor: string;
  institution: string;
  status: string;
  next_term: number;
  terms_total: number;
}

interface Term {
  grant_id: number;
  term_index: number;
  status: string;
}

interface Institution {
  address: string;
  name: string;
  status: string;
}

interface DemoData {
  stats: Stats;
  grants: Grant[];
  institutions: Institution[];
}

function unwrap<T>(body: T[] | { items: T[] }): T[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object" && Array.isArray((body as { items: T[] }).items)) {
    return (body as { items: T[] }).items;
  }
  return [];
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} returned ${res.status}`);
  return (await res.json()) as T;
}

/** Waits for the devstack indexer to expose the seeded demo data. */
async function waitForDemoData(timeoutMs = 90_000): Promise<DemoData> {
  const deadline = Date.now() + timeoutMs;
  let lastError = "no response yet";
  while (Date.now() < deadline) {
    try {
      const stats = await getJson<Stats>("/api/stats");
      const grants = unwrap(await getJson<Grant[] | { items: Grant[] }>("/api/grants"));
      const institutions = unwrap(
        await getJson<Institution[] | { items: Institution[] }>("/api/institutions"),
      );
      if (grants.length >= 2 && institutions.some((i) => i.status === "verified")) {
        return { stats, grants, institutions };
      }
      lastError = `found ${grants.length} grants and ${institutions.filter((i) => i.status === "verified").length} verified institutions`;
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw new Error(
    `Demo data is not available at ${API_BASE} (${lastError}). Start the backend ` +
      `devstack with START_LEDGER set below the first demo grant event, then rerun.`,
  );
}

let demo: DemoData;
let grantWithTermStates: Grant | null = null;

test.beforeAll(async () => {
  demo = await waitForDemoData();
  for (const grant of demo.grants) {
    const terms = unwrap(
      await getJson<Term[] | { items: Term[] }>(`/api/grants/${grant.grant_id}/terms`),
    );
    const hasReleased = terms.some((t) => t.status === "released");
    const hasPending = terms.some((t) => t.status === "pending");
    if (hasReleased && hasPending) {
      grantWithTermStates = grant;
      break;
    }
  }
});

test("dashboard renders protocol stats and both demo grants", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  const statCards: Array<[string, number]> = [
    ["Verified institutions", demo.stats.institutions_live],
    ["Grants", demo.stats.grants_total],
    ["Terms released", demo.stats.terms_released],
  ];
  for (const [label, value] of statCards) {
    const card = page.getByText(label, { exact: true }).locator("..");
    await expect(card).toContainText(String(value));
  }

  // "Both demo grants" are the two most recent grants in the seeded read model.
  const demoGrants = demo.grants.slice(0, 2);
  expect(demoGrants).toHaveLength(2);
  for (const grant of demoGrants) {
    await expect(
      page.getByRole("link", { name: `Grant #${grant.grant_id}` }).first(),
    ).toBeVisible();
  }
});

test("grant detail shows released and pending terms", async ({ page }) => {
  expect(
    grantWithTermStates,
    "no demo grant has both a released and a pending term",
  ).not.toBeNull();
  const grant = grantWithTermStates as Grant;

  await page.goto(`/grants/${grant.grant_id}`);
  await expect(page.getByRole("heading", { name: `Grant #${grant.grant_id}` })).toBeVisible();
  await expect(page.getByText("Released to institution").first()).toBeVisible();
  await expect(page.getByText("Awaiting attestation").first()).toBeVisible();
});

test("institutions page lists the verified demo school", async ({ page }) => {
  const verified = demo.institutions.find((i) => i.status === "verified");
  expect(verified, "no verified demo institution is seeded").toBeTruthy();

  await page.goto("/institutions");
  await expect(page.getByRole("heading", { name: "Institutions" })).toBeVisible();
  await expect(page.getByText(verified!.name, { exact: true }).first()).toBeVisible();
});
