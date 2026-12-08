import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Security headers for every deployment (Docker/standalone as well as Vercel,
// where vercel.json sets the same values). The nonce-based script CSP is a
// per-request header set in src/proxy.ts (FE-FOUND-018); this static one keeps
// framing blocked on paths the proxy skips (static files).
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // KI-FE-132: Docker/standalone deployments had no HSTS (Vercel adds its own). Browsers ignore it over
  // plain http, so local `next start` is unaffected. This host only: no includeSubDomains/preload
  // (those are a domain-wide decision for the owner).
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // standalone is for production Docker builds only — Turbopack panics with it in dev
  output: process.env.NODE_ENV === 'production' ? 'standalone' : undefined,
  images: {
    remotePatterns: [
      // Local dev media
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/media/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000", pathname: "/media/**" },
      // Cloudflare R2 public bucket
      { protocol: "https", hostname: "*.r2.dev", pathname: "/**" },
      // Render production API
      { protocol: "https", hostname: "pakpropai-api.onrender.com", pathname: "/media/**" },
    ],
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  sourcemaps: { disable: false },
  webpack: {
    treeshake: { removeDebugLogging: true },
    automaticVercelMonitors: false,
  },
});
