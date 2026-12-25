import { defineConfig, devices } from "@playwright/test";

/**
 * Shared Playwright configuration.
 *  - `pnpm test:e2e` runs the demo-flow smoke suite (#6) against a local
 *    devstack backend (started separately, see README).
 *  - `pnpm test:memory` runs the dashboard memory-profiling test (#146).
 * The Next.js dev server is started automatically unless E2E_BASE_URL (or the
 * legacy PLAYWRIGHT_BASE_URL) points at an already-running frontend.
 */
const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL =
  process.env.E2E_BASE_URL ?? process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const apiURL = process.env.E2E_API_URL ?? "http://127.0.0.1:8080";
const externalServer = Boolean(process.env.E2E_BASE_URL || process.env.PLAYWRIGHT_BASE_URL);

export default defineConfig({
  testDir: "./e2e",
  // Performance budget measurements need a production build and their own
  // config (playwright.perf.config.ts / `pnpm perf:measure`).
  testIgnore: /performance\.spec\.ts/,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    headless: true,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalServer
    ? undefined
    : {
        command: `pnpm exec next dev --hostname 127.0.0.1 --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: {
          API_URL: apiURL,
          NEXT_PUBLIC_API_URL: apiURL,
        },
      },
});
