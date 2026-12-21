import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Security headers for every deployment (production runs in Docker: owner decision
// 2026-12-12). The nonce-based script CSP is a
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
  poweredByHeader: false, // QA-FE-006: do not advertise the framework
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  // standalone is for production Docker builds only — Turbopack panics with it in dev
  output: process.env.NODE_ENV === 'production' ? 'standalone' : undefined,
  // /docs reads docs/user-manuals at runtime (UX-DOC-002); internal guides must never ship with it.
  outputFileTracingExcludes: { "/*": ["./docs/user-manuals/internal/**"], "/docs/**": ["./docs/user-manuals/internal/**"] },
  images: {
    remotePatterns: [
      // Local dev media
      { protocol: "http", hostname: "localhost", port: "8000", pathname: "/media/**" },
      { protocol: "http", hostname: "127.0.0.1", port: "8000", pathname: "/media/**" },
      // Media storage (backend uses Cloudinary). Pages use <img>, so this only matters for next/image.
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" },
    ],
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: true,
  // QA-FE-005: upload client source maps to Sentry, then remove them from the build so they are never served
  // (explicit: the SDK's default differs between its webpack and Turbopack paths).
  sourcemaps: { disable: false, deleteSourcemapsAfterUpload: true },
  webpack: {
    treeshake: { removeDebugLogging: true },
    automaticVercelMonitors: false,
  },
});
