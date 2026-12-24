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
    env: { TZ: "UTC", LANG: "en_US.UTF-8" },
    // Playwright end-to-end specs live in e2e/ and run under Playwright, not
    // vitest; exclude them so `vitest run` does not try to collect them.
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});
