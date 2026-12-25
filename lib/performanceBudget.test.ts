import { describe, expect, it } from "vitest";
import performanceBudget from "../performance-budget.json";
import bundleBudget from "../bundle-budget.json";
import {
  evaluatePerformanceBudget,
  formatBudgetReport,
  validatePerformanceBudget,
} from "../scripts/performance-budget.mjs";

const baseConfig = {
  bundle: {
    js: { limitBytes: 1000 },
    css: { limitBytes: 500 },
  },
  webVitals: {
    fcp: { limitMs: 2000 },
    tti: { limitMs: 4000 },
  },
  routes: ["/"],
};

const passingMetrics = {
  bundle: { jsBytes: 900, cssBytes: 400 },
  routes: {
    "/": { fcpMs: 1000, ttiMs: 3000 },
  },
};

describe("performance budget config", () => {
  it("is valid and keeps bundle limits in sync with bundle-budget.json", () => {
    expect(validatePerformanceBudget(performanceBudget)).toEqual([]);
    expect(performanceBudget.bundle.js.limitBytes).toBe(bundleBudget.limits.js);
    expect(performanceBudget.bundle.css.limitBytes).toBe(bundleBudget.limits.css);
    expect(performanceBudget.routes.length).toBeGreaterThan(0);
  });

  it("rejects missing or non-positive thresholds", () => {
    const errors = validatePerformanceBudget({
      bundle: { js: { limitBytes: 0 }, css: {} },
      webVitals: { fcp: { limitMs: -1 } },
      routes: [],
    });
    expect(errors).toEqual(
      expect.arrayContaining([
        "bundle.js.limitBytes must be a positive number",
        "bundle.css.limitBytes must be a positive number",
        "webVitals.fcp.limitMs must be a positive number",
        "webVitals.tti.limitMs must be a positive number",
        "routes must be a non-empty array of paths starting with /",
      ]),
    );
  });
});

describe("evaluatePerformanceBudget", () => {
  it("passes when every metric is within budget", () => {
    const report = evaluatePerformanceBudget(baseConfig, passingMetrics);
    expect(report.passed).toBe(true);
    expect(report.failures).toEqual([]);
    expect(report.rows).toHaveLength(4);
    expect(formatBudgetReport(report)).toContain("All performance budgets passed.");
  });

  it("fails when bundle size exceeds its limit", () => {
    const report = evaluatePerformanceBudget(baseConfig, {
      ...passingMetrics,
      bundle: { jsBytes: 2000, cssBytes: 400 },
    });
    expect(report.passed).toBe(false);
    expect(report.failures).toEqual(["Client JavaScript: 2.00 kB exceeds budget 1.00 kB"]);
  });

  it("fails when FCP or TTI exceeds its limit", () => {
    const report = evaluatePerformanceBudget(baseConfig, {
      ...passingMetrics,
      routes: { "/": { fcpMs: 2500, ttiMs: 4500 } },
    });
    expect(report.passed).toBe(false);
    expect(report.failures).toEqual([
      "First Contentful Paint (FCP) on /: 2500ms exceeds budget 2000ms",
      "Time to Interactive (TTI) on /: 4500ms exceeds budget 4000ms",
    ]);
    expect(formatBudgetReport(report)).toContain("### Failed budgets");
  });

  it("fails when a configured route was not measured", () => {
    const report = evaluatePerformanceBudget(
      { ...baseConfig, routes: ["/", "/help"] },
      passingMetrics,
    );
    expect(report.passed).toBe(false);
    expect(report.failures).toEqual([
      "First Contentful Paint (FCP) on /help: missing measurement",
      "Time to Interactive (TTI) on /help: missing measurement",
    ]);
  });
});
