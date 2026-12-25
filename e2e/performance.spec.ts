import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type BrowserContext, type Page } from "@playwright/test";

// Performance budget measurements (#123). Thresholds live in
// performance-budget.json and are enforced by scripts/performance-budget.mjs.
//
// Measurements are taken against the production build with no network/CPU
// throttling so they stay comparable on the repo's standard GitHub-hosted
// runner without external services. FCP comes from the Paint Timing API. TTI
// is approximated as the later of loadEventEnd and the end of the last
// main-thread long task (>50ms) seen during a short settle window after load.

interface PerfProbe {
  fcpMs: number | null;
  longTaskEndMs: number;
}

interface RouteMetrics {
  fcpMs: number;
  ttiMs: number;
}

const METRICS_PATH = path.join(process.cwd(), "perf-results", "metrics.json");

async function installProbe(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const probe: PerfProbe = { fcpMs: null, longTaskEndMs: 0 };
    (window as unknown as { __perfProbe?: PerfProbe }).__perfProbe = probe;

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === "first-contentful-paint") probe.fcpMs = entry.startTime;
        }
      }).observe({ type: "paint", buffered: true });
    } catch {
      // Fall back to performance.getEntriesByName below.
    }

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          probe.longTaskEndMs = Math.max(probe.longTaskEndMs, entry.startTime + entry.duration);
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // Long Task API is Chromium-only; TTI then falls back to load timing.
    }
  });
}

async function measureRoute(page: Page, route: string): Promise<RouteMetrics> {
  await page.goto(route, { waitUntil: "load", timeout: 60_000 });
  await page.waitForFunction(
    () => {
      const probe = (window as unknown as { __perfProbe?: PerfProbe }).__perfProbe;
      return probe?.fcpMs != null;
    },
    null,
    { timeout: 10_000 },
  );
  // Give hydration/effects a brief window to schedule long tasks, then read.
  await page.waitForTimeout(500);

  const raw = await page.evaluate(() => {
    const probe = (window as unknown as { __perfProbe?: PerfProbe }).__perfProbe;
    const paints = performance.getEntriesByName("first-contentful-paint");
    const nav = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    const fcp =
      probe?.fcpMs ??
      (paints[0] as PerformanceEntry | undefined)?.startTime ??
      nav?.domContentLoadedEventEnd ??
      0;
    const loadEnd = nav?.loadEventEnd ?? nav?.domContentLoadedEventEnd ?? fcp;
    return {
      fcpMs: fcp,
      loadEndMs: loadEnd,
      lastLongTaskEndMs: probe?.longTaskEndMs ?? 0,
    };
  });

  return {
    fcpMs: Math.round(raw.fcpMs),
    ttiMs: Math.round(Math.max(raw.fcpMs, raw.loadEndMs, raw.lastLongTaskEndMs)),
  };
}

test("collect FCP and TTI metrics for budgeted routes", async ({ browser }) => {
  test.setTimeout(120_000);
  const config = JSON.parse(
    await readFile(path.join(process.cwd(), "performance-budget.json"), "utf8"),
  ) as { routes: string[] };
  const routes = Array.isArray(config.routes) ? config.routes : ["/"];
  const results: Record<string, RouteMetrics> = {};

  for (const route of routes) {
    // A fresh context per route keeps each measurement cache-cold.
    const context = await browser.newContext();
    await installProbe(context);
    const page = await context.newPage();
    results[route] = await measureRoute(page, route);
    await context.close();
  }

  await mkdir(path.dirname(METRICS_PATH), { recursive: true });
  await writeFile(
    METRICS_PATH,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        baseURL: test.info().project.use.baseURL,
        routes: results,
      },
      null,
      2,
    )}\n`,
  );
  console.log("Collected performance metrics:", JSON.stringify(results));
});
