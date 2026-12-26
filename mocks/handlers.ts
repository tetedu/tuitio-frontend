import { http, HttpResponse } from "msw";
import type { GrantMessage, SignedMessage } from "../lib/messages";
import {
  mockActivity,
  mockDueTerms,
  mockGrants,
  mockIndexerStatus,
  mockInstitutions,
  mockMessages,
  mockStats,
  mockTerms,
} from "./data";

const byPath = (path: string) => new RegExp(`${path}(?:\\?.*)?$`);

function isSignedMessage(value: unknown): value is SignedMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    Number.isInteger(message.grant_id) &&
    typeof message.sender === "string" &&
    (message.term_index === null || Number.isInteger(message.term_index)) &&
    typeof message.body === "string" &&
    typeof message.sent_at === "number" &&
    typeof message.signature === "string"
  );
}

function compareBigInt(a: string, b: string) {
  const left = BigInt(a);
  const right = BigInt(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

function createStreamBody() {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const activity of mockActivity) {
        controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(activity)}\n\n`));
      }
    },
  });
}

export const handlers = [
  http.get(byPath("/api/stats"), () => HttpResponse.json(mockStats)),

  http.get(byPath("/api/indexer"), () => HttpResponse.json(mockIndexerStatus)),

  http.get(byPath("/api/institutions"), () =>
    HttpResponse.json({ items: mockInstitutions, next_cursor: null }),
  ),

  http.get(byPath("/api/institutions/[^/]+"), ({ request }) => {
    const address = decodeURIComponent(new URL(request.url).pathname.split("/").at(-1) ?? "");
    const institution = mockInstitutions.find((item) => item.address === address);
    if (!institution) {
      return HttpResponse.json({ error: "institution not found" }, { status: 404 });
    }
    return HttpResponse.json(institution);
  }),

  http.get(byPath("/api/grants/due"), ({ request }) => {
    const asOf = new URL(request.url).searchParams.get("as_of");
    const due =
      asOf === null
        ? mockDueTerms
        : mockDueTerms.filter((term) => term.release_after <= Number(asOf));
    return HttpResponse.json({
      items: due,
      as_of: asOf === null ? Math.floor(Date.now() / 1000) : Number(asOf),
      next_cursor: null,
    });
  }),

  http.get(byPath("/api/grants"), ({ request }) => {
    const query = new URL(request.url).searchParams;
    let grants = mockGrants.filter(
      (grant) =>
        (!query.has("sponsor") || grant.sponsor === query.get("sponsor")) &&
        (!query.has("institution") || grant.institution === query.get("institution")) &&
        (!query.has("status") || grant.status === query.get("status")),
    );

    switch (query.get("order")) {
      case "most-funded":
        grants = [...grants].sort((a, b) => compareBigInt(b.locked_amount, a.locked_amount));
        break;
      case "most-overdue":
        grants = [...grants].sort(
          (a, b) =>
            (mockTerms[b.grant_id]?.[b.next_term]?.release_after ?? 0) -
            (mockTerms[a.grant_id]?.[a.next_term]?.release_after ?? 0),
        );
        break;
      default:
        grants = [...grants].sort((a, b) => b.created_at - a.created_at);
    }

    return HttpResponse.json({ items: grants, next_cursor: null });
  }),

  http.get(byPath("/api/grants/\\d+/terms"), ({ request }) => {
    const grantId = Number(new URL(request.url).pathname.split("/").at(-2));
    const terms = mockTerms[grantId];
    if (!terms) return HttpResponse.json({ error: "grant not found" }, { status: 404 });
    return HttpResponse.json(terms);
  }),

  http.get(byPath("/api/grants/\\d+/messages"), ({ request }) => {
    const grantId = Number(new URL(request.url).pathname.split("/").at(-2));
    if (!mockGrants.some((grant) => grant.grant_id === grantId)) {
      return HttpResponse.json({ error: "grant not found" }, { status: 404 });
    }
    return HttpResponse.json({ items: mockMessages.get(grantId) ?? [], next_cursor: null });
  }),

  http.post(byPath("/api/grants/\\d+/messages"), async ({ request }) => {
    const grantId = Number(new URL(request.url).pathname.split("/").at(-2));
    const grant = mockGrants.find((item) => item.grant_id === grantId);
    if (!grant) return HttpResponse.json({ error: "grant not found" }, { status: 404 });

    const body: unknown = await request.json();
    if (!isSignedMessage(body) || body.grant_id !== grantId || body.body.length > 2_000) {
      return HttpResponse.json({ error: "invalid message" }, { status: 400 });
    }
    if (body.sender !== grant.sponsor && body.sender !== grant.institution) {
      return HttpResponse.json({ error: "sender is not a grant party" }, { status: 403 });
    }

    const message: GrantMessage = {
      id: Math.max(0, ...(mockMessages.get(grantId) ?? []).map((item) => item.id)) + 1,
      grant_id: body.grant_id,
      sender: body.sender,
      term_index: body.term_index,
      body: body.body,
      sent_at: body.sent_at,
    };
    mockMessages.set(grantId, [...(mockMessages.get(grantId) ?? []), message]);
    return new HttpResponse(null, { status: 201 });
  }),

  http.get(byPath("/api/grants/\\d+"), ({ request }) => {
    const grantId = Number(new URL(request.url).pathname.split("/").at(-1));
    const grant = mockGrants.find((item) => item.grant_id === grantId);
    if (!grant) return HttpResponse.json({ error: "grant not found" }, { status: 404 });
    return HttpResponse.json(grant);
  }),

  http.get(byPath("/api/activity"), ({ request }) => {
    const limit = Number(new URL(request.url).searchParams.get("limit") ?? mockActivity.length);
    return HttpResponse.json({ items: mockActivity.slice(0, limit), next_cursor: null });
  }),

  http.get(
    byPath("/api/stream/activity"),
    () =>
      new HttpResponse(createStreamBody(), { headers: { "Content-Type": "text/event-stream" } }),
  ),
];
