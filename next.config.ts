import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Cloudflare email obfuscation otherwise inserts links inside React buttons
  // before hydration. Keep the existing static and private cache policies.
  async headers() {
    const html = (source: string, policy: string) => ({
      source,
      headers: [{ key: "Cache-Control", value: `${policy}, no-transform` }],
    });
    return [
      ...["/", "/about", "/resume", "/resume/print", "/privacy"].map(path =>
        html(path, "s-maxage=31536000")),
      ...["/contact", "/career/:path*", "/visitors"].map(path =>
        html(path, "private, no-cache, no-store, max-age=0, must-revalidate")),
    ];
  },
  serverExternalPackages: ["maxmind"],
  outputFileTracingIncludes: {
    "/api/analytics/visit": ["./node_modules/@ip-location-db/dbip-city-mmdb/**/*"],
  },
  allowedDevOrigins: ["127.0.0.1"],
  webpack(config, { dev }) {
    // Immutable releases never reuse a previous build cache. Avoid spending
    // scarce production disk on a cache that is discarded after each build.
    if (!dev) config.cache = false;
    return config;
  },
};

export default nextConfig;
