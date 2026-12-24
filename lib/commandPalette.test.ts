import { describe, expect, it } from "vitest";
import {
  ACTION_COMMANDS,
  PAGE_COMMANDS,
  commandScore,
  filterCommands,
  fuzzyScore,
  grantCommand,
  institutionCommand,
  type CommandEntry,
} from "./commandPalette";
import type { Grant, Institution } from "./api";

const grant = (over: Partial<Grant> = {}): Grant => ({
  grant_id: 42,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKEN",
  term_amount: 10_000_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: 30_000_000,
  ...over,
});

const institution = (over: Partial<Institution> = {}): Institution => ({
  address: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  payout: "GPAYOUT",
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: 1_760_000_000,
  ...over,
});

describe("fuzzyScore (#161)", () => {
  it("ranks exact and prefix matches above interior substrings", () => {
    const exact = fuzzyScore("dashboard", "Dashboard")!;
    const prefix = fuzzyScore("dash", "Dashboard")!;
    const interior = fuzzyScore("board", "Dashboard")!;
    expect(exact).toBeGreaterThan(prefix);
    expect(prefix).toBeGreaterThan(interior);
  });

  it("matches ordered subsequences with gaps", () => {
    expect(fuzzyScore("g42", "Grant #42")).not.toBeNull();
    expect(fuzzyScore("univ", "Example University")).not.toBeNull();
    expect(fuzzyScore("fund", "Fund a grant")).not.toBeNull();
  });

  it("rejects characters that are absent or out of order", () => {
    expect(fuzzyScore("xyz", "Grant #42")).toBeNull();
    expect(fuzzyScore("24", "Grant #42")).toBeNull();
    expect(fuzzyScore("", "anything")).toBe(0);
  });
});

describe("command palette search", () => {
  const entries: CommandEntry[] = [
    ...PAGE_COMMANDS,
    ...ACTION_COMMANDS,
    grantCommand(grant()),
    institutionCommand(institution()),
  ];

  it("returns all entries in order for an empty query", () => {
    expect(filterCommands(entries, "   ")).toBe(entries);
  });

  it("finds a grant by id, with or without #", () => {
    const byBare = filterCommands(entries, "42");
    const byHash = filterCommands(entries, "#42");
    expect(byBare.map((e) => e.href)).toContain("/grants/42");
    expect(byHash.map((e) => e.href)).toContain("/grants/42");
  });

  it("matches multiple tokens across fields", () => {
    const results = filterCommands(entries, "univ ng");
    expect(results[0]).toMatchObject({
      label: "Example University",
      href: "/institutions/GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    });
  });

  it("finds static pages and actions", () => {
    expect(filterCommands(entries, "fund grant").map((e) => e.href)).toContain("/sponsor");
    expect(filterCommands(entries, "copy link").map((e) => e.actionId)).toContain(
      "copy-link",
    );
  });

  it("returns no results for an unrelated query", () => {
    expect(filterCommands(entries, "zzzzzz")).toEqual([]);
  });

  it("scores entries and exposes descriptions containing status", () => {
    const entry = grantCommand(grant());
    expect(entry.description).toContain("Active");
    expect(entry.description).toContain("GSCH…AAAA");
    expect(commandScore("active", entry)).not.toBeNull();
  });
});
