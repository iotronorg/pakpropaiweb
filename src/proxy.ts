import { NextRequest, NextResponse } from "next/server";
import { buildCsp, createNonce } from "@/lib/security/csp";

// `/listings/` is the public listing page (FE-PUB-002): open to everyone, signed in or not.
// `/l/` trades a message link for a one-page session (FE-PUB-003, FBG-014): it must open signed out.
// `/compare` is the public comparison shared from WhatsApp (FE-PUB-004).
// `/viewings/` and `/threads/` open signed out too (FE-PUB-004): the page asks for the WhatsApp code
// itself (SCR-PUB-016) and keeps the visitor there; a password sign-in is one link away.
// `/suspended` (SCR-AUTH-010): the session was refused because the account was deactivated.
const PUBLIC_PATHS = ["/login", "/register", "/forgot-password", "/terms", "/privacy-policy", "/payments/return", "/payments/deal-lock", "/listings/", "/l/", "/compare", "/viewings/", "/threads/", "/suspended", "/docs", "/help-images/", "/opengraph-image", "/sitemap.xml", "/robots.txt"];

/**
 * Backend links (FE-PUB-001): the resolver page reads the session and redirects into `/w`, so
 * these follow the workspace rule. A signed-out visit keeps the link in `?next=`. (`/viewings/` and
 * `/threads/` are consumer pages as well and open signed out: PUBLIC_PATHS.)
 */
const LINK_PREFIXES = ["/leads/", "/appointments/", "/inbox/whatsapp/", "/saved-searches/"];

/**
 * Membership-based workspaces (FRONTEND_ARCHITECTURE §4.2). The proxy only
 * checks that a session cookie exists; the workspace layout decides access from
 * the session bootstrap, and the API enforces it. The legacy `user_role` cookie
 * (account type) must not route these paths.
 */
// `/moderation` (WS-MOD, FE-MOD-001): market moderators can have any account type, so only the session
// cookie is checked; the moderation layout checks the scope (FE-FOUND-022).
// `/admin` (WS-ADM, FE-ADMIN-001): the console checks the platform role and each section's capability
// from the session; the legacy account-type cookie no longer routes it (a signed-out visit keeps `next`).
const WORKSPACE_PREFIXES = ["/w/", "/account/", "/moderation/", "/admin/", ...LINK_PREFIXES];
// `/account` (WS-ACC, FE-ACC-002): the user's own pages, for every account type — so, like /w, only a
// session cookie is checked; the account layout loads the session.
// `/client` (SCR-AUTH-009, FE-PUB-004): a consumer's page on the web; the page itself checks the session.
const WORKSPACE_PAGES = ["/403", "/w", "/account", "/moderation", "/client", "/admin"];

export function isWorkspacePath(pathname: string): boolean {
  return WORKSPACE_PAGES.includes(pathname) || WORKSPACE_PREFIXES.some((p) => pathname.startsWith(p));
}

const ROLE_PATHS: Record<string, string> = {
  admin: "/admin",
  agent: "/agent",
  developer: "/organization",
};

/**
 * Continue to the page with a per-request script nonce (FE-FOUND-018). Next
 * reads the nonce from the request's CSP header during SSR and puts it on its
 * own scripts; the same policy goes on the response. `CSP_REPORT_ONLY=1`
 * switches to report-only (for rolling out to a new environment).
 */
function next(req: NextRequest): NextResponse {
  const nonce = createNonce();
  const policy = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    apiUrl: process.env.NEXT_PUBLIC_API_URL,
    wsUrl: process.env.NEXT_PUBLIC_WS_URL,
    sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  });
  const header = process.env.CSP_REPORT_ONLY === "1" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(header, policy);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set(header, policy);
  return res;
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const token = req.cookies.get("access_token")?.value;
  const role = req.cookies.get("user_role")?.value;

  // Authenticated users on "/" → their home. Agents and developers go through
  // /w, which picks their organization or falls back to the legacy dashboard
  // (FE-AUTH-001 / FE-SHELL-002, owner decision session 6).
  if (pathname === "/" && token && role) {
    // Clients too (FE-PUB-004): `/w` sends a consumer with no organization to `/client`.
    const home = role === "agent" || role === "developer" || role === "client" ? "/w" : ROLE_PATHS[role];
    if (home) return NextResponse.redirect(new URL(home, req.url));
  }

  // "/" is public — show landing page for unauthenticated visitors
  if (pathname === "/") return next(req);

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return next(req);
  }

  // Component gallery: development builds only (the page itself 404s in production).
  if (pathname.startsWith("/dev/") && process.env.NODE_ENV !== "production") {
    return next(req);
  }

  // An alert's stop link works signed out (FE-PUB-003): `/saved-searches/{id}?stop=<token>`.
  if (pathname.startsWith("/saved-searches/") && req.nextUrl.searchParams.has("stop")) return next(req);

  if (isWorkspacePath(pathname)) {
    if (token || req.cookies.get("refresh_token")?.value) return next(req);
    const login = new URL("/login", req.url);
    login.searchParams.set("next", pathname + req.nextUrl.search);
    return NextResponse.redirect(login);
  }

  if (!token || !role) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const allowedBase = ROLE_PATHS[role];
  if (!allowedBase) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (!pathname.startsWith(allowedBase)) {
    return NextResponse.redirect(new URL(allowedBase, req.url));
  }

  return next(req);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|public).*)"],
};
