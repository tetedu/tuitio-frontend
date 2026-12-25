const baseUrl = process.env.LHCI_URL?.trim() || "http://localhost:3000";

module.exports = {
  ci: {
    collect: {
      // Use a preview deploy URL when provided; otherwise start the local build.
      startServerCommand: process.env.LHCI_URL ? undefined : "pnpm start",
      startServerReadyPattern: "Ready in",
      startServerReadyTimeout: 60_000,
      url: [`${baseUrl}/`, `${baseUrl}/institutions`],
      numberOfRuns: 1,
      settings: {
        chromeFlags: "--no-sandbox --headless=new",
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.7 }],
        "categories:accessibility": ["error", { minScore: 0.85 }],
        "categories:best-practices": ["warn", { minScore: 0.8 }],
        "categories:seo": ["warn", { minScore: 0.8 }],
        "resource-summary:script:size": ["error", { maxNumericValue: 500_000 }],
        "resource-summary:total:size": ["error", { maxNumericValue: 1_200_000 }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.1 }],
      },
    },
    upload: {
      target: "temporary-public-storage",
    },
  },
};
