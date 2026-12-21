/**
 * FE-FOUND-018: per-request nonce CSP. Next reads the nonce from the request's
 * CSP header (forwarded by the proxy as an `x-middleware-request-*` header) and
 * stamps its scripts with it.
 */
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { buildCsp, createNonce, originOf } from "@/lib/security/csp";

const directive = (policy: string, name: string) =>
  policy.split("; ").find((d) => d.startsWith(name + " "))?.split(" ").slice(1) ?? [];

describe("buildCsp", () => {
  const prod = buildCsp({
    nonce: "abc",
    isDev: false,
    apiUrl: "https://api.realtron.ai/api/v1",
    wsUrl: "wss://ws.realtron.ai",
    sentryDsn: "https://key@o1.ingest.sentry.io/42",
  });

  it("allows scripts only by nonce (strict-dynamic), never inline or eval in production", () => {
    expect(directive(prod, "script-src")).toEqual(["'self'", "'nonce-abc'", "'strict-dynamic'"]);
    expect(prod).not.toContain("unsafe-eval");
    expect(directive(prod, "script-src")).not.toContain("'unsafe-inline'");
  });

  it("connects only to self, the API (http + ws), the websocket host and Sentry", () => {
    expect(directive(prod, "connect-src")).toEqual([
      "'self'", "https://api.realtron.ai", "wss://api.realtron.ai", "wss://ws.realtron.ai", "https://o1.ingest.sentry.io",
    ]);
  });

  it("blocks framing, plugins and base/form hijacking", () => {
    for (const d of ["frame-ancestors", "object-src", "frame-src"]) expect(directive(prod, d)).toEqual(["'none'"]);
    expect(directive(prod, "base-uri")).toEqual(["'self'"]);
    expect(directive(prod, "form-action")).toEqual(["'self'"]);
    expect(prod).toContain("upgrade-insecure-requests");
  });

  it("adds eval and local hosts only in development", () => {
    const dev = buildCsp({ nonce: "n", isDev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toEqual(expect.arrayContaining(["http://localhost:8000", "ws://localhost:8001"]));
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("ignores values that aren't URLs", () => {
    expect(originOf("not a url")).toBeNull();
    expect(originOf(undefined)).toBeNull();
    expect(directive(buildCsp({ nonce: "n", isDev: false, apiUrl: "http://localhost:8000/api/v1", sentryDsn: "" }), "connect-src"))
      .toEqual(["'self'", "http://localhost:8000", "ws://localhost:8000"]);
    // http API (local production build): no forced upgrade
    expect(buildCsp({ nonce: "n", isDev: false, apiUrl: "http://localhost:8000/api/v1" })).not.toContain("upgrade-insecure-requests");
  });
});

describe("createNonce", () => {
  it("is 128-bit base64 and unique per call", () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(createNonce()).not.toBe(a);
  });
});

describe("proxy CSP", () => {
  function nonceOf(policy: string | null) {
    return policy?.match(/'nonce-([^']+)'/)?.[1];
  }

  it("sets the same fresh nonce on the response and the forwarded request", () => {
    const res = proxy(new NextRequest(new URL("/login", "http://app.test")));
    const policy = res.headers.get("content-security-policy");
    const nonce = nonceOf(policy);
    expect(nonce).toBeTruthy();
    expect(res.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(nonceOf(res.headers.get("x-middleware-request-content-security-policy"))).toBe(nonce);

    const again = proxy(new NextRequest(new URL("/login", "http://app.test")));
    expect(nonceOf(again.headers.get("content-security-policy"))).not.toBe(nonce);
  });

  it("does not put a policy on redirects", () => {
    const res = proxy(new NextRequest(new URL("/agent/leads", "http://app.test")));
    expect(res.headers.get("location")).toBe("http://app.test/login");
    expect(res.headers.get("content-security-policy")).toBeNull();
  });

  it("switches to report-only with CSP_REPORT_ONLY=1", () => {
    process.env.CSP_REPORT_ONLY = "1";
    try {
      const res = proxy(new NextRequest(new URL("/", "http://app.test")));
      expect(res.headers.get("content-security-policy")).toBeNull();
      expect(nonceOf(res.headers.get("content-security-policy-report-only"))).toBeTruthy();
    } finally {
      delete process.env.CSP_REPORT_ONLY;
    }
  });
});
