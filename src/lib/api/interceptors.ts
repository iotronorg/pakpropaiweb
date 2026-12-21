/**
 * Axios request/response pipeline (FRONTEND_ARCHITECTURE §7.3):
 *   1. X-Request-ID          every request
 *   2. X-Organization-ID     when a WS-ORG route set the active org (and the call
 *                            did not set it explicitly)
 *   3. X-CSRFToken           on POST/PUT/PATCH/DELETE
 *   4. 401 → one shared token refresh for all concurrent requests, replay once
 *      (not for `link_scope`: a one-page session from a message link, FBG-014; not for
 *      `user_inactive`: the account was deactivated → `/suspended`, SCR-AUTH-010).
 *      Concurrent refreshes would race the backend's refresh-token rotation, so
 *      they must be single-flight.
 *      A refresh answered `auth.refresh_superseded` (QA-BE-037) lost a race with another tab, whose new cookies
 *      are already in the browser: pause briefly and replay; one more refresh is allowed if that replay still
 *      gets a 401 (the winner's answer had not landed). Never an ended session.
 *   5. 403 "CSRF Failed" on a write → fetch a CSRF cookie once and replay (KI-FE-135: `auth/csrf/` is
 *      unauthenticated, so the backend's per-network anonymous limit can leave a page without the cookie;
 *      Django refuses such a request before the view runs, so the replay can't write twice).
 *
 * Rejections stay AxiosErrors so existing screens keep working; new code calls
 * `toApiError(err)` (lib/api/errors) to read them.
 */
import type { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { worksSignedOut } from "@/lib/session/signed-out-pages";
import axios from "axios";
import { activeUserId, isExpired, waitForSignIn } from "@/lib/session/expiry";
import { getActiveOrganization, newRequestId } from "./request-context";

const MUTATING = new Set(["post", "put", "patch", "delete"]);

/** Endpoints where a 401 is an answer (wrong password, bad OTP), not an expired session. */
const NO_REFRESH_PATHS = [
  "/auth/login/",
  "/auth/token/refresh/",
  "/auth/otp/",
  "/auth/mfa/verify/",
  "/auth/logout/",
  "/auth/registration/",
  "/organizations/register/",
  "/auth/password/reset/",
];

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean; _csrfRetry?: boolean; _superseded?: boolean };

/** How long a request that lost a refresh race waits for the winning tab's cookies (QA-BE-037). */
export const SUPERSEDED_PAUSE_MS = 300;

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1]!) : null;
}

/**
 * A 401 that a refresh can't fix: the session works, but only for one page (FBG-014 message links:
 * `link_scope`). Refreshing would fail and end the session; the page explains instead.
 */
function isLinkScoped(error: AxiosError): boolean {
  const data = error.response?.data as { error_info?: { code?: unknown } } | undefined;
  return data?.error_info?.code === "link_scope";
}

/**
 * A 401 for a deactivated account: a refresh can't fix it either. simplejwt answers
 * `{"detail": "User is inactive", "code": "user_inactive", "error_info": {"code": "authentication_failed"}}`
 * (pakpropai@c045d69, checked live): the specific code is the top-level one; the envelope's is generic (FBG-104).
 */
function isInactive(error: AxiosError): boolean {
  const data = error.response?.data as { code?: unknown; error_info?: { code?: unknown } } | undefined;
  return data?.code === "user_inactive" || data?.error_info?.code === "user_inactive";
}

/**
 * The refresh lost a race with another tab (QA-BE-037): the backend refused a refresh token that a concurrent
 * refresh of the same session replaced seconds ago, and left the browser's newer cookies alone.
 */
function isSuperseded(error: unknown): boolean {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) return false;
  const data = error.response.data as { code?: unknown; error_info?: { code?: unknown } } | undefined;
  return data?.code === "auth.refresh_superseded" || data?.error_info?.code === "auth.refresh_superseded";
}

function defaultAccountInactive(): "leaving" | void {
  if (typeof window === "undefined" || window.location.pathname === "/suspended") return;
  // Intentional hard navigation: outside React, and it drops every in-memory cache of the refused session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
  window.location.assign("/suspended");
  return "leaving";
}

/** Django's CSRF refusal (`{"detail": "CSRF Failed: …", "error_info": {"code": "permission_denied"}}`). */
function isCsrfFailure(error: AxiosError): boolean {
  if (error.response?.status !== 403) return false;
  const data = error.response.data as { detail?: unknown } | undefined;
  return typeof data?.detail === "string" && data.detail.startsWith("CSRF Failed");
}

function isNoRefreshPath(url: string | undefined): boolean {
  if (!url) return false;
  return NO_REFRESH_PATHS.some((p) => url.includes(p));
}

export type InterceptorOptions = {
  baseUrl: string;
  /** The refresh was refused. A returned promise makes the request wait, then replay; otherwise it fails. */
  onSessionExpired?: () => void | Promise<void>;
  /**
   * The account was deactivated (`user_inactive`). Defaults to opening `/suspended`. Returning `"leaving"` (the
   * page is being replaced) holds the refused request instead of failing it (UX-AUD-088).
   */
  onAccountInactive?: () => "leaving" | void;
  /** Injected for tests. */
  refresh?: () => Promise<unknown>;
  /** Injected for tests: sets the `csrftoken` cookie (`GET auth/csrf/`). */
  fetchCsrf?: () => Promise<unknown>;
  /** Injected for tests: the wait after a lost refresh race. */
  pause?: (ms: number) => Promise<void>;
};

function defaultSessionExpired(): void | Promise<void> {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/login")) return;
  // Pages that work signed out: the request fails and the page treats the visitor as signed out.
  if (worksSignedOut(window.location.pathname, window.location.search)) return;
  // Someone was working here: show the message and wait (FE-AUTH-004). First load: plain redirect.
  if (activeUserId()) return waitForSignIn();
  const next = window.location.pathname + window.location.search;
  // Intentional hard navigation: runs outside React (no router), and a full
  // reload drops every in-memory cache from the expired session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
  window.location.href = `/login?next=${encodeURIComponent(next)}`;
}

export function installInterceptors(instance: AxiosInstance, options: InterceptorOptions): void {
  const refresh =
    options.refresh ??
    (() => axios.post(`${options.baseUrl}/auth/token/refresh/`, {}, { withCredentials: true }));
  const onSessionExpired = options.onSessionExpired ?? defaultSessionExpired;
  const onAccountInactive = options.onAccountInactive ?? defaultAccountInactive;
  const fetchCsrf =
    options.fetchCsrf ?? (() => axios.get(`${options.baseUrl}/auth/csrf/`, { withCredentials: true }));

  const pause = options.pause ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  let refreshInFlight: Promise<unknown> | null = null;
  let csrfInFlight: Promise<unknown> | null = null;

  instance.interceptors.request.use((config) => {
    const headers = config.headers;
    if (!headers.has("X-Request-ID")) headers.set("X-Request-ID", newRequestId());

    const orgId = getActiveOrganization();
    if (orgId && !headers.has("X-Organization-ID")) headers.set("X-Organization-ID", orgId);

    if (MUTATING.has((config.method ?? "").toLowerCase())) {
      const token = readCookie("csrftoken");
      if (token) headers.set("X-CSRFToken", token);
    }
    return config;
  });

  instance.interceptors.response.use(
    (res) => res,
    async (error: AxiosError) => {
      const original = error.config as RetriableConfig | undefined;
      if (original && !original._csrfRetry && isCsrfFailure(error)) {
        original._csrfRetry = true;
        if (!csrfInFlight) {
          csrfInFlight = fetchCsrf().finally(() => {
            csrfInFlight = null;
          });
        }
        try {
          await csrfInFlight;
        } catch {
          return Promise.reject(error);
        }
        const token = readCookie("csrftoken");
        if (!token) return Promise.reject(error);
        original.headers.set("X-CSRFToken", token);
        original.headers.delete("X-Request-ID");
        return instance(original);
      }
      if (error.response?.status === 401 && isInactive(error)) {
        // UX-AUD-088: while the browser loads /suspended, a failed session would make the page guards send it to
        // /login instead; Safari lets that later navigation win. The page is going away, so the request waits.
        if (onAccountInactive() === "leaving") return new Promise<never>(() => {});
        return Promise.reject(error);
      }
      if (error.response?.status !== 401 || !original || original._retry || isNoRefreshPath(original.url) || isLinkScoped(error)) {
        return Promise.reject(error);
      }
      original._retry = true;
      try {
        // Already ended: don't ask again, join the wait below.
        if (isExpired()) throw new axios.AxiosError("expired", undefined, undefined, undefined, error.response);
        if (!refreshInFlight) {
          refreshInFlight = refresh().finally(() => {
            refreshInFlight = null;
          });
        }
        await refreshInFlight;
      } catch (refreshError) {
        // Another tab refreshed first; its cookies are (about to be) in the browser. Once per request.
        if (isSuperseded(refreshError)) {
          // Lost twice in a row: fail this request, but the session is not over.
          if (original._superseded) return Promise.reject(error);
          original._superseded = true;
          original._retry = false;
          await pause(SUPERSEDED_PAUSE_MS);
          original.headers.delete("X-Request-ID");
          return instance(original);
        }
        // Only a refusal ends the session; offline, throttled or a server error doesn't.
        const status = axios.isAxiosError(refreshError) ? refreshError.response?.status : undefined;
        if (axios.isAxiosError(refreshError) && status !== 401 && status !== 403) return Promise.reject(refreshError);
        const signedIn = onSessionExpired();
        if (!signedIn) return Promise.reject(error);
        await signedIn;
      }
      // Fresh request id for the replay; same org/CSRF rules apply.
      original.headers.delete("X-Request-ID");
      return instance(original);
    },
  );
}
