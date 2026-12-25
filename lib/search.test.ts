import { describe, it, expect } from "vitest";
import {
  normalizeQuery,
  institutionMatches,
  filterInstitutions,
  grantMatches,
  filterGrants,
} from "./search";
import type { Grant, Institution } from "./api";

const institution = (over: Partial<Institution> = {}): Institution => ({
  address: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  payout: "GPAYOUTBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
  name: "Example University",
  country: "KE",
  status: "verified",
  registered_at: 0,
  ...over,
});

const grant = (over: Partial<Grant> = {}): Grant => ({
  grant_id: 42,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GBENEFICIARYBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB",
  institution: "GSCHOOLCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC",
  token: "USDC",
  term_amount: "100",
  terms_total: 4,
  next_term: 0,
  status: "active",
  created_at: 0,
  locked_amount: "400",
  ...over,
});

describe("normalizeQuery", () => {
  it("trims and lower-cases", () => {
    expect(normalizeQuery("  Example  ")).toBe("example");
  });
});

describe("institutionMatches", () => {
  it("matches an empty query against everything", () => {
    expect(institutionMatches(institution(), "")).toBe(true);
    expect(institutionMatches(institution(), "   ")).toBe(true);
  });

  it("matches name case-insensitively", () => {
    expect(institutionMatches(institution({ name: "Nairobi Tech" }), "nairobi")).toBe(true);
  });

  it("matches country, status and address substrings", () => {
    expect(institutionMatches(institution({ country: "KE" }), "ke")).toBe(true);
    expect(institutionMatches(institution({ status: "suspended" }), "susp")).toBe(true);
    expect(institutionMatches(institution({ address: "GSCHOOLXYZ" }), "schoolxyz")).toBe(true);
  });

  it("does not match an unrelated term", () => {
    expect(institutionMatches(institution({ name: "Alpha" }), "omega")).toBe(false);
  });
});

describe("filterInstitutions", () => {
  const items = [
    institution({ name: "Alpha University", country: "KE" }),
    institution({ name: "Beta College", country: "NG" }),
  ];

  it("returns the original list for an empty query (same reference)", () => {
    expect(filterInstitutions(items, "")).toBe(items);
  });

  it("filters to the matching institutions", () => {
    expect(filterInstitutions(items, "beta").map((i) => i.name)).toEqual(["Beta College"]);
    expect(filterInstitutions(items, "ng").map((i) => i.name)).toEqual(["Beta College"]);
  });
});

describe("grantMatches", () => {
  it("matches an empty query against everything", () => {
    expect(grantMatches(grant(), "")).toBe(true);
  });

  it("matches the grant id, bare or #-prefixed", () => {
    expect(grantMatches(grant({ grant_id: 42 }), "42")).toBe(true);
    expect(grantMatches(grant({ grant_id: 42 }), "#42")).toBe(true);
  });

  it("matches token, status and participant addresses", () => {
    expect(grantMatches(grant({ token: "USDC" }), "usdc")).toBe(true);
    expect(grantMatches(grant({ status: "cancelled" }), "cancel")).toBe(true);
    expect(grantMatches(grant({ sponsor: "GSPONSORXYZ" }), "sponsorxyz")).toBe(true);
  });

  it("does not match an unrelated term", () => {
    expect(grantMatches(grant({ grant_id: 42 }), "99")).toBe(false);
  });
});

describe("filterGrants", () => {
  const items = [
    grant({ grant_id: 1, status: "active" }),
    grant({ grant_id: 2, status: "completed" }),
  ];

  it("returns the original list for an empty query", () => {
    expect(filterGrants(items, "")).toBe(items);
  });

  it("filters to the matching grants", () => {
    expect(filterGrants(items, "completed").map((g) => g.grant_id)).toEqual([2]);
    expect(filterGrants(items, "#1").map((g) => g.grant_id)).toEqual([1]);
  });
});
