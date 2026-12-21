/** FE-FOUND-018 (Sentry part) — telemetry scrubbing. */
import type { ErrorEvent } from "@sentry/nextjs";
import { ApiError } from "@/lib/api/errors";
import { scrubBreadcrumb, scrubEvent, scrubText, scrubTransaction, scrubValue } from "@/lib/telemetry/scrub";

describe("scrubText", () => {
  it("removes emails, phone numbers and secret query params", () => {
    expect(scrubText("Lead ali.khan@example.com called +92 300 1234567")).toBe("Lead [email] called [phone]");
    expect(scrubText("call 0300-1234567 now")).toBe("call [phone] now");
    expect(scrubText("/auth/verify?token=abc123&next=/w")).toBe("/auth/verify?token=[redacted]&next=/w");
    // KI-FE-130: message-link and alert-stop tokens.
    expect(scrubText("https://app.test/l/Zx9_k-2Q?utm=wa")).toBe("https://app.test/l/[redacted]?utm=wa");
    expect(scrubText("/saved-searches/5?stop=s3cr3t")).toBe("/saved-searches/5?stop=[redacted]");
    expect(scrubText("/w/x/listings/7")).toBe("/w/x/listings/7");
  });

  it("keeps short numbers, ids and dates", () => {
    expect(scrubText("Listing 4512 · 10 marla · 2026-12-03")).toBe("Listing 4512 · 10 marla · 2026-12-03");
    expect(scrubText("org 3f2a91c0-1b2c-4d5e-8f90-123456789abc")).toBe("org 3f2a91c0-1b2c-4d5e-8f90-123456789abc");
  });
});

describe("scrubValue", () => {
  it("redacts content keys and scrubs nested strings", () => {
    expect(scrubValue({ body: "Assalam o alaikum", meta: { note: "x", to: "+971501234567" }, count: 3 })).toEqual({
      body: "[redacted]",
      meta: { note: "[redacted]", to: "[phone]" },
      count: 3,
    });
  });
});

describe("scrubBreadcrumb", () => {
  it("drops console breadcrumbs and scrubs others", () => {
    expect(scrubBreadcrumb({ category: "console", message: "payload {...}" })).toBeNull();
    expect(scrubBreadcrumb({ category: "fetch", data: { url: "/leads/?phone=923001234567", status_code: 200 } })).toEqual({
      category: "fetch",
      message: undefined,
      data: { url: "/leads/?phone=[phone]", status_code: 200 },
    });
  });
});

describe("scrubEvent", () => {
  const base: ErrorEvent = {
    type: undefined,
    message: "Failed for a@b.co",
    exception: { values: [{ type: "Error", value: "Duplicate phone +923001234567" }] },
    request: { url: "https://app.test/w/x?otp=123456", cookies: { access_token: "t" }, data: { password: "p" }, headers: { Cookie: "a=b", "User-Agent": "UA" } },
    user: { id: "u1", email: "a@b.co", ip_address: "1.2.3.4" },
    extra: { message_body: "hello", attempt: 2 },
  };

  it("strips PII from message, exception, request, user and extra", () => {
    const e = scrubEvent(base);
    expect(e.message).toBe("Failed for [email]");
    expect(e.exception?.values?.[0].value).toBe("Duplicate phone [phone]");
    expect(e.request).toEqual({ url: "https://app.test/w/x?otp=[redacted]", query_string: undefined, headers: { "User-Agent": "UA" } });
    expect(e.user).toEqual({ id: "u1" });
    expect(e.extra).toEqual({ message_body: "[redacted]", attempt: 2 });
  });

  it("tags the backend request id from an ApiError", () => {
    const err = new ApiError({ status: 500, code: "server_error", message: "Boom", requestId: "req-42ab" });
    expect(scrubEvent({ type: undefined }, { originalException: err }).tags).toEqual({ request_id: "req-42ab" });
  });

  it("drops a user without an id", () => {
    expect(scrubEvent({ type: undefined, user: { email: "a@b.co" } }).user).toBeUndefined();
  });
});

describe("Sentry user context (FE-FOUND-018)", () => {
  it("sets only the user id on sign-in and clears it on sign-out", async () => {
    const Sentry = await import("@sentry/nextjs");
    const spy = Sentry.setUser as jest.Mock;
    const { setTelemetryUser } = await import("@/lib/telemetry/user");
    setTelemetryUser("u-1");
    expect(spy).toHaveBeenLastCalledWith({ id: "u-1" });
    setTelemetryUser(null);
    expect(spy).toHaveBeenLastCalledWith(null);
  });
});

describe("scrubTransaction (KI-FE-130)", () => {
  it("scrubs the name, request and span URLs of performance events", () => {
    const e = scrubTransaction({
      type: "transaction",
      transaction: "/l/Zx9_k-2Q",
      request: { url: "https://app.test/saved-searches/5?stop=s3cr3t", cookies: { a: "b" } },
      spans: [{ description: "GET https://api.test/api/v1/auth/verify?token=abc", data: { "http.url": "https://app.test/l/tok?x=1", phone: "+923001234567" } }],
      user: { id: "u1", email: "a@b.co" },
    } as unknown as Parameters<typeof scrubTransaction>[0]);
    expect(e.transaction).toBe("/l/[redacted]");
    expect(e.request).toEqual({ url: "https://app.test/saved-searches/5?stop=[redacted]", query_string: undefined });
    expect(e.spans?.[0]).toEqual({ description: "GET https://api.test/api/v1/auth/verify?token=[redacted]", data: { "http.url": "https://app.test/l/[redacted]?x=1", phone: "[redacted]" } });
    expect(e.user).toEqual({ id: "u1" });
  });
});
