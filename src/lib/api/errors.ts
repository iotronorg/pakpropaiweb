/**
 * Normalised API errors (FRONTEND_ARCHITECTURE §5.3, §7.3).
 *
 * The backend adds an envelope to every JSON error under /api/ (ADR-017,
 * pakpropai apps/core/errors.py):
 *
 *   { ...original DRF body,
 *     "error_info": { "status": 400, "code": "validation_error",
 *                     "message": "…", "fields": { "phone": ["…"] } },
 *     "request_id": "3f2a…" }
 *
 * `toApiError` turns any thrown value (Axios error, network failure, anything)
 * into one `ApiError` so screens never parse response bodies themselves.
 */
import { isAxiosError } from "axios";

export type ApiErrorKind =
  | "network"          // no response (offline, DNS, CORS, timeout)
  | "unauthenticated"  // 401
  | "forbidden"        // 403 (not a feature flag)
  | "feature_disabled" // 403 code feature_disabled → hide entry point
  | "not_found"        // 404 — never distinguish from "no access"
  | "conflict"         // 409
  | "validation"       // 400 with field errors / 422
  | "throttled"        // 429
  | "server"           // 5xx
  | "unknown";

export class ApiError extends Error {
  readonly status: number;            // 0 when there was no response
  readonly code: string;              // stable machine code, e.g. "validation_error"
  readonly fields: Record<string, string[]>;
  /** Backend session 51 (FBG-146): the first error's code per field (`required`, `licence.permit_required`, …). */
  readonly fieldCodes: Record<string, string>;
  readonly requestId: string | null;
  readonly retryAfterSeconds: number | null;
  readonly kind: ApiErrorKind;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    fields?: Record<string, string[]>;
    fieldCodes?: Record<string, string>;
    requestId?: string | null;
    retryAfterSeconds?: number | null;
    /** Override the status-derived kind (client-side errors have no status). */
    kind?: ApiErrorKind;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.fields = init.fields ?? {};
    this.fieldCodes = init.fieldCodes ?? {};
    this.requestId = init.requestId ?? null;
    this.retryAfterSeconds = init.retryAfterSeconds ?? null;
    this.kind = init.kind ?? classify(init.status, init.code, this.fields);
  }

  /** First message for a form field, if the server rejected it. */
  fieldError(name: string): string | undefined {
    return this.fields[name]?.[0];
  }

  get hasFieldErrors(): boolean {
    return Object.keys(this.fields).length > 0;
  }
}

function classify(status: number, code: string, fields: Record<string, string[]>): ApiErrorKind {
  if (status === 0) return "network";
  if (status === 401) return "unauthenticated";
  if (status === 403) return code === "feature_disabled" ? "feature_disabled" : "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 422) return "validation";
  if (status === 400) return Object.keys(fields).length > 0 || code === "validation_error" ? "validation" : "unknown";
  if (status === 429) return "throttled";
  if (status >= 500) return "server";
  return "unknown";
}

const FALLBACK_MESSAGES: Record<ApiErrorKind, string> = {
  network: "Can't reach the server. Check your connection and try again.",
  unauthenticated: "Your session has ended. Sign in again.",
  forbidden: "You don't have permission to do this.",
  feature_disabled: "This feature isn't available.",
  not_found: "Not found, or you don't have access.",
  conflict: "This was changed by someone else. Refresh and try again.",
  validation: "Some details need attention.",
  throttled: "Too many requests. Wait a moment and try again.",
  server: "Something went wrong on our side. Try again shortly.",
  unknown: "Something went wrong. Try again.",
};

type Envelope = {
  error_info?: { status?: number; code?: string; message?: string; fields?: unknown; field_codes?: unknown };
  request_id?: string;
  detail?: unknown;
  error?: unknown;
  /** Some views answer `{detail, code}` without the envelope (e.g. the fraud blacklist, FBG-110). */
  code?: unknown;
  /** Seconds to wait, on every 429 from a rate limit (FBG-088). */
  retry_after?: unknown;
};

/** DRF field errors can be nested lists/objects; flatten to string[] per field. */
function normaliseFields(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const messages = flattenMessages(value);
    if (messages.length) out[key] = messages;
    // Nested field errors ({attributes: {plot_number: [...]}}) are also kept per key, dotted
    // ("attributes.plot_number"), the shape the backend uses for publish problems.
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [sub, subValue] of Object.entries(value as Record<string, unknown>)) {
        const subMessages = flattenMessages(subValue);
        if (subMessages.length) out[`${key}.${sub}`] = subMessages;
      }
    }
  }
  return out;
}

function flattenMessages(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(flattenMessages);
  if (typeof value === "object") return Object.values(value as Record<string, unknown>).flatMap(flattenMessages);
  return [String(value)];
}

function parseRetryAfter(header: unknown): number | null {
  if (typeof header !== "string" && typeof header !== "number") return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(String(header));
  if (Number.isNaN(date)) return null;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function headerValue(headers: unknown, name: string): unknown {
  if (!headers || typeof headers !== "object") return undefined;
  const h = headers as Record<string, unknown> & { get?: (n: string) => unknown };
  if (typeof h.get === "function") {
    const v = h.get(name);
    if (v != null) return v;
  }
  return h[name] ?? h[name.toLowerCase()];
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (isAxiosError(error)) {
    const response = error.response;
    if (!response) {
      return new ApiError({ status: 0, code: error.code === "ECONNABORTED" ? "timeout" : "network_error", message: FALLBACK_MESSAGES.network });
    }
    const status = response.status;
    const data = (response.data && typeof response.data === "object" ? response.data : {}) as Envelope;
    const info = data.error_info ?? {};
    const code =
      (typeof info.code === "string" && info.code) || (typeof data.code === "string" && data.code) || `http_${status}`;
    const fields = normaliseFields(info.fields);
    const fieldCodes =
      info.field_codes && typeof info.field_codes === "object" && !Array.isArray(info.field_codes)
        ? Object.fromEntries(Object.entries(info.field_codes as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string"))
        : {};
    const kind = classify(status, code, fields);
    const serverMessage =
      (typeof info.message === "string" && info.message) ||
      (typeof data.detail === "string" && data.detail) ||
      (typeof data.error === "string" && data.error) ||
      "";
    const requestId =
      (typeof data.request_id === "string" && data.request_id) ||
      (headerValue(response.headers, "x-request-id") as string | undefined) ||
      null;
    return new ApiError({
      status,
      code,
      message: serverMessage || FALLBACK_MESSAGES[kind],
      fields,
      fieldCodes,
      requestId,
      // The header needs CORS exposure; the body copy (FBG-088) is always readable.
      retryAfterSeconds: parseRetryAfter(headerValue(response.headers, "retry-after")) ?? parseRetryAfter(data.retry_after),
    });
  }

  const message = error instanceof Error && error.message ? error.message : FALLBACK_MESSAGES.unknown;
  return new ApiError({ status: 0, code: "client_error", message, kind: "unknown" });
}

/**
 * Django REST Framework's stock sentences: always English, and no more than the status says. Ours, in the
 * reader's language, replace them (UX-J13).
 */
const STOCK_MESSAGES: readonly RegExp[] = [
  /^Request was throttled\b/,
  /^You do not have permission to perform this action\.?$/,
  /^Not found\.?$/,
  /^No .+ matches the given query\.?$/,
  /^Authentication credentials were not provided\.?$/,
  /^Given token not valid for any token type\.?$/,
  /^Method ".+" not allowed\.?$/,
];

/**
 * The message the backend wrote for this error, or null when only a generic English one is
 * available (no response, 5xx, empty message, a stock sentence) — screens then show a translated one: `useErrorMessage()`.
 */
export function ownMessage(error: unknown): string | null {
  const e = toApiError(error);
  if (e.kind === "server" || e.kind === "network" || !e.message || e.message === FALLBACK_MESSAGES[e.kind]) return null;
  if (STOCK_MESSAGES.some((m) => m.test(e.message))) return null;
  return e.message;
}

/**
 * Apply server field errors to a react-hook-form instance.
 * Returns the messages that matched no known field (show them in a form-level alert).
 */
export function applyFieldErrors<TField extends string>(
  error: unknown,
  setError: (name: TField, value: { type: string; message: string }) => void,
  knownFields: readonly TField[],
  /** Words for a failure without field errors: `useErrorMessage()`. */
  say: (error: unknown) => string,
): string[] {
  const e = toApiError(error);
  const unmatched: string[] = [];
  for (const [field, messages] of Object.entries(e.fields)) {
    if ((knownFields as readonly string[]).includes(field)) {
      setError(field as TField, { type: "server", message: messages[0] ?? "" });
    } else {
      unmatched.push(...messages);
    }
  }
  if (!e.hasFieldErrors) unmatched.push(say(e));
  return unmatched;
}
