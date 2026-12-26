import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { addresses, mockActivity, mockGrants, mockInstitutions, resetMockMessages } from "./data";
import { server } from "./server";

// https so the scheme is not an insecure-request finding; MSW intercepts before
// any socket is opened, so no TLS handshake ever happens against this host.
const API = "https://backend.test";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetMockMessages();
});
afterAll(() => server.close());

describe("API mocks", () => {
  it("serves dashboard stats and paginated grants, institutions, and activity", async () => {
    const [stats, grants, institutions, activity, indexer] = await Promise.all([
      fetch(`${API}/api/stats`).then((res) => res.json()),
      fetch(`${API}/api/grants`).then((res) => res.json()),
      fetch(`${API}/api/institutions`).then((res) => res.json()),
      fetch(`${API}/api/activity?limit=2`).then((res) => res.json()),
      fetch(`${API}/api/indexer`).then((res) => res.json()),
    ]);

    expect(stats).toMatchObject({ institutions_total: 3, grants_total: 3, grants_active: 2 });
    expect(grants.items.map((grant: { grant_id: number }) => grant.grant_id)).toEqual([
      105, 104, 106,
    ]);
    expect(institutions.items).toHaveLength(mockInstitutions.length);
    expect(activity.items).toEqual(mockActivity.slice(0, 2));
    expect(indexer).toMatchObject({ lag_ledgers: 3, last_gap_at: null });
  });

  it("filters and sorts grants and returns detail, terms, and due terms", async () => {
    const filtered = await fetch(
      `${API}/api/grants?sponsor=${addresses.sponsor}&status=active&order=most-funded`,
    ).then((res) => res.json());
    const grant = await fetch(`${API}/api/grants/104`).then((res) => res.json());
    const terms = await fetch(`${API}/api/grants/104/terms`).then((res) => res.json());
    const due = await fetch(`${API}/api/grants/due`).then((res) => res.json());
    const institution = await fetch(`${API}/api/institutions/${addresses.institution}`).then(
      (res) => res.json(),
    );

    expect(filtered.items.map((item: { grant_id: number }) => item.grant_id)).toEqual([105, 104]);
    expect(grant.grant_id).toBe(104);
    expect(terms.map((term: { status: string }) => term.status)).toEqual([
      "released",
      "attested",
      "pending",
      "pending",
    ]);
    expect(due.items).toHaveLength(1);
    expect(institution.name).toBe("Northstar Community College");
  });

  it("returns a clear not-found response for unknown resources", async () => {
    const [grant, institution] = await Promise.all([
      fetch(`${API}/api/grants/999`),
      fetch(`${API}/api/institutions/unknown-institution`),
    ]);
    expect(grant.status).toBe(404);
    expect(institution.status).toBe(404);
  });

  it("accepts a grant-party message and returns it in the thread", async () => {
    const message = {
      grant_id: 104,
      sender: mockGrants[0].sponsor,
      term_index: 1,
      body: "The latest progress report looks good.",
      sent_at: 1_798_245_700,
      signature: "mock-signature",
    };
    const response = await fetch(`${API}/api/grants/104/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(message),
    });
    const thread = await fetch(`${API}/api/grants/104/messages`).then((res) => res.json());

    expect(response.status).toBe(201);
    expect(thread.items.at(-1)).toMatchObject({
      id: 3,
      body: message.body,
      sender: message.sender,
    });
  });

  it("streams activity events using the backend SSE format", async () => {
    const response = await fetch(`${API}/api/stream/activity`);
    const reader = response.body!.getReader();
    const { value } = await reader.read();
    await reader.cancel();

    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(new TextDecoder().decode(value)).toContain(`data: ${JSON.stringify(mockActivity[0])}`);
  });
});
