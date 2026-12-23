import { describe, it, expect } from "vitest";
import {
  DEFAULT_GRANT_CONTROLS,
  DEFAULT_GRANT_SORT,
  GRANT_SORT_OPTIONS,
  GRANT_STATUS_OPTIONS,
  buildGrantFilters,
} from "./grantQuery";

describe("grant list controls (#38, #39)", () => {
  it("offers the three sort orders backed by the API order param", () => {
    expect(GRANT_SORT_OPTIONS.map((o) => o.value)).toEqual([
      "newest",
      "most-funded",
      "most-overdue",
    ]);
    expect(DEFAULT_GRANT_SORT).toBe("newest");
    expect(GRANT_SORT_OPTIONS.some((o) => o.value === DEFAULT_GRANT_SORT)).toBe(true);
  });

  it("offers all statuses plus every grant status", () => {
    expect(GRANT_STATUS_OPTIONS.map((o) => o.value)).toEqual([
      "",
      "active",
      "completed",
      "cancelled",
    ]);
  });

  it("defaults to newest first with no sponsor, institution or status filter", () => {
    expect(buildGrantFilters(DEFAULT_GRANT_CONTROLS)).toEqual({ order: "newest" });
  });

  it("trims and forwards sponsor, institution and status filters", () => {
    expect(
      buildGrantFilters({
        search: "ignored",
        sponsor: "  GSPONSOR  ",
        institution: " GSCHOOL ",
        status: "active",
        order: "most-overdue",
      }),
    ).toEqual({
      sponsor: "GSPONSOR",
      institution: "GSCHOOL",
      status: "active",
      order: "most-overdue",
    });
  });

  it("omits whitespace-only filters", () => {
    expect(
      buildGrantFilters({
        search: "1",
        sponsor: "   ",
        institution: "",
        status: "  ",
        order: "most-funded",
      }),
    ).toEqual({ order: "most-funded" });
  });
});
