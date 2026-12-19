/**
 * MSW server for component/integration tests (FRONTEND_QA_STRATEGY, FRONTEND_ARCHITECTURE §3).
 *
 *   import { setupMswServer, server, apiUrl } from "@/test/server";
 *   import { http, HttpResponse } from "msw";
 *   setupMswServer();                       // per test file
 *   server.use(http.get(apiUrl("/leads/"), () => HttpResponse.json(page([...]))));
 *
 * Unhandled requests fail the test, so every API call a component makes must
 * be declared. Fixtures follow the backend shapes (envelope errors, pagination).
 */
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { sessionClosed } from "@/lib/session/expiry";
import { MARKETS } from "./markets";

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export const apiUrl = (path: string) => `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;

/** Answered by default: public market config (FE-FOUND-011, every listing form), the caller's invites and notifications. */
const defaultHandlers = [
  // Signed out: the backend refuses the refresh.
  http.post(apiUrl("/auth/token/refresh/"), () => apiError(401, "auth.refresh_missing", "No refresh token cookie.")),
  // The shells show an invitations banner (FE-ACC-002): no open invites unless a test says otherwise.
  http.get(apiUrl("/organizations/invites/"), () => HttpResponse.json([])),
  // The shells and the notification pages ask what the assistant waits for (FE-AI-006): nothing unless a test says otherwise.
  http.get(apiUrl("/pending-actions/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
  // The console header has a bell (FE-ADMIN-019): nothing to show unless a test says otherwise.
  http.get(apiUrl("/notifications/"), () => HttpResponse.json({ count: 0, unread_count: 0, results: [] })),
  // Owners and admins choose a listing's agent (FE-ANL-007): nobody to choose unless a test says otherwise.
  http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([])),
  // `/client` lists the person's upcoming viewings (UX-AUD-105): none unless a test says otherwise.
  http.get(apiUrl("/viewings/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
  // The fraud check offers the markets (FBG-165).
  http.get(apiUrl("/markets/"), () => HttpResponse.json({ count: 0, results: [] })),
  http.get(apiUrl("/markets/:code/"), ({ params }) => {
    const m = MARKETS[String(params.code).toUpperCase()];
    return m
      ? HttpResponse.json(m)
      : HttpResponse.json({ detail: "Unknown market.", error_info: { status: 404, code: "markets.not_found", message: "Unknown market." } }, { status: 404 });
  }),
];

export const server = setupServer(...defaultHandlers);

export function setupMswServer(): void {
  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  afterEach(() => {
    server.resetHandlers();
    sessionClosed(); // module state: one test's user must not reach the next
  });
  afterAll(() => server.close());
}

/** DRF PageNumberPagination body. */
export function page<T>(results: T[], opts: { count?: number; next?: string | null } = {}) {
  return { count: opts.count ?? results.length, next: opts.next ?? null, previous: null, results };
}

/** ADR-017 error envelope response. */
export function apiError(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string[]>,
  requestId = "test-request-id",
) {
  return HttpResponse.json(
    { detail: message, error_info: { status, code, message, ...(fields ? { fields } : {}) }, request_id: requestId },
    { status, headers: { "X-Request-ID": requestId } },
  );
}
