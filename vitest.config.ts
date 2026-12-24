import { fileURLToPath } from "node:url";
import { defineConfig, configDefaults } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Vitest covers unit/snapshot tests; Playwright e2e specs run separately
    // via `pnpm test:memory`.
    include: ["**/*.test.{ts,tsx}"],
    // Playwright end-to-end specs live in e2e/ and run under Playwright, not
    // vitest; exclude them so `vitest run` does not try to collect them.
    exclude: [...configDefaults.exclude, ".next/**", "e2e/**"],
    env: { TZ: "UTC", LANG: "en_US.UTF-8" },
  },
});
