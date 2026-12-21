/**
 * Telemetry privacy — FRONTEND_ARCHITECTURE "PII in telemetry": Sentry events
 * carry no phone numbers, emails or message bodies; user context is the user
 * ID only. API failures are tagged with the backend request id for
 * correlation (`X-Request-ID`).
 *
 * Pure functions (no Sentry import) so they're unit-testable and shared by
 * the client, server and edge configs.
 */
import type { Breadcrumb, ErrorEvent, EventHint, NodeOptions } from "@sentry/nextjs";

/** Sentry's performance event (not exported by name from @sentry/nextjs). */
export type TransactionEvent = Parameters<NonNullable<NodeOptions["beforeSendTransaction"]>>[0];

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// 8+ digits, optionally starting with "+", allowing spaces, dashes, dots,
// brackets; not part of a longer token (ids, UUIDs, hashes).
const PHONE = /(?<![\w.-])\+?\d[\d\s().-]{6,}\d(?![\w-])/g;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SECRET_PARAM = /([?&](?:token|access_token|refresh_token|code|otp|password|key|signature|stop)=)[^&#\s]+/gi;
// Message links carry their one-time token in the path (`/l/{token}`, FBG-014; KI-FE-130).
const LINK_TOKEN_PATH = /(\/l\/)[^/?#\s]+/g;

/** Keys whose values are user content and are always dropped. */
const CONTENT_KEYS = new Set([
  "body", "text", "message_body", "content", "caption", "description", "notes", "note",
  "password", "otp", "token", "access", "refresh", "phone", "email", "whatsapp_number", "name", "first_name", "last_name",
]);

export function scrubText(value: string): string {
  return value.replace(SECRET_PARAM, "$1[redacted]").replace(LINK_TOKEN_PATH, "$1[redacted]").replace(EMAIL, "[email]").replace(PHONE, (m) => (!ISO_DATE.test(m) && m.replace(/\D/g, "").length >= 8 ? "[phone]" : m));
}

export function scrubValue(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return scrubText(value);
  if (depth > 4 || value == null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = CONTENT_KEYS.has(k.toLowerCase()) ? "[redacted]" : scrubValue(v, depth + 1);
  }
  return out;
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb | null {
  // Console logs may contain anything (API payloads, form values).
  if (crumb.category === "console") return null;
  return {
    ...crumb,
    message: crumb.message ? scrubText(crumb.message) : crumb.message,
    data: crumb.data ? (scrubValue(crumb.data) as Breadcrumb["data"]) : crumb.data,
  };
}

function requestIdOf(hint?: EventHint): string | undefined {
  const err = hint?.originalException as { requestId?: unknown; response?: { headers?: Record<string, unknown> } } | undefined;
  if (!err || typeof err !== "object") return undefined;
  if (typeof err.requestId === "string" && err.requestId) return err.requestId;
  const header = err.response?.headers?.["x-request-id"];
  return typeof header === "string" ? header : undefined;
}

/** `beforeSend` body shared by all runtimes. */
export function scrubEvent(event: ErrorEvent, hint?: EventHint): ErrorEvent {
  const e: ErrorEvent = { ...event };
  if (e.message) e.message = scrubText(e.message);
  if (e.exception?.values) {
    e.exception = {
      ...e.exception,
      values: e.exception.values.map((v) => ({ ...v, value: v.value ? scrubText(v.value) : v.value })),
    };
  }
  if (e.breadcrumbs) e.breadcrumbs = e.breadcrumbs.map(scrubBreadcrumb).filter((b): b is Breadcrumb => b !== null);
  if (e.request) {
    // Cookies and request bodies never leave the device.
    const request = { ...e.request };
    delete request.cookies;
    delete request.data;
    e.request = {
      ...request,
      url: request.url ? scrubText(request.url) : request.url,
      query_string: typeof request.query_string === "string" ? scrubText(request.query_string) : undefined,
      headers: request.headers ? Object.fromEntries(Object.entries(request.headers).filter(([k]) => !/cookie|authorization|csrf/i.test(k))) : undefined,
    };
  }
  if (e.user) e.user = e.user.id != null ? { id: e.user.id } : undefined;
  if (e.extra) e.extra = scrubValue(e.extra) as ErrorEvent["extra"];
  const requestId = requestIdOf(hint);
  if (requestId) e.tags = { ...e.tags, request_id: requestId };
  return e;
}

/**
 * `beforeSendTransaction` (KI-FE-130): performance events bypass `beforeSend`, and their name, request and
 * spans carry URLs (`/l/{token}`, `?stop=`, `?token=`). Span data is scrubbed like event extras.
 */
export function scrubTransaction(event: TransactionEvent): TransactionEvent {
  const e: TransactionEvent = { ...event };
  if (e.transaction) e.transaction = scrubText(e.transaction);
  if (e.request) {
    const request = { ...e.request };
    delete request.cookies;
    delete request.data;
    e.request = { ...request, url: request.url ? scrubText(request.url) : request.url, query_string: typeof request.query_string === "string" ? scrubText(request.query_string) : undefined };
  }
  if (e.spans) {
    e.spans = e.spans.map((span) => ({
      ...span,
      description: span.description ? scrubText(span.description) : span.description,
      data: span.data ? (scrubValue(span.data) as typeof span.data) : span.data,
    }));
  }
  if (e.breadcrumbs) e.breadcrumbs = e.breadcrumbs.map(scrubBreadcrumb).filter((b): b is Breadcrumb => b !== null);
  if (e.user) e.user = e.user.id != null ? { id: e.user.id } : undefined;
  return e;
}
