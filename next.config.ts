import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  /* config options here */
};

// Source-map upload runs during `next build` when org, project and a Sentry
// auth token are configured. Without credentials the build still succeeds and
// source maps are not uploaded.
const hasSentryUpload = Boolean(
  process.env.SENTRY_ORG &&
    process.env.SENTRY_PROJECT &&
    process.env.SENTRY_AUTH_TOKEN,
);

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  widenClientFileUpload: true,
  sourcemaps: {
    upload: hasSentryUpload,
    injectDebugIds: hasSentryUpload,
    delete: true,
  },
  errorHandler: (err) => {
    if (hasSentryUpload) {
      console.warn("[sentry] source map upload failed:", err.message);
    }
  },
});
