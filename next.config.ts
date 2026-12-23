import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Serve AVIF first, then WebP, and fall back to the source format.
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 420, 640, 768, 1024, 1280, 1536, 1920],
    imageSizes: [16, 28, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 2678400,
    // No third-party image hosts are used today. If a remote host is added,
    // allow it here with the most specific pathname possible, for example:
    // { protocol: "https", hostname: "cdn.example.com", pathname: "/images/**" }
    remotePatterns: [],
  },
};

export default nextConfig;
