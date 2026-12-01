import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PATHS = ["/login", "/register", "/payments/return", "/payments/deal-lock"];

/**
 * Membership-based workspaces (FRONTEND_ARCHITECTURE §4.2). The proxy only
 * checks that a session cookie exists; the workspace layout decides access from
 * the session bootstrap, and the API enforces it. The legacy `user_role` cookie
 * (account type) must not route these paths.
 */
const WORKSPACE_PREFIXES = ["/w/"];
const WORKSPACE_PAGES = ["/403"];

export function isWorkspacePath(pathname: string): boolean {
  return WORKSPACE_PAGES.includes(pathname) || WORKSPACE_PREFIXES.some((p) => pathname.startsWith(p));
}

const ROLE_PATHS: Record<string, string> = {
  admin: "/admin",
  agent: "/agent",
  developer: "/organization",
};

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const token = req.cookies.get("access_token")?.value;
  const role = req.cookies.get("user_role")?.value;

  // Authenticated users on "/" → send to their dashboard
  if (pathname === "/" && token && role) {
    const allowedBase = ROLE_PATHS[role];
    if (allowedBase) return NextResponse.redirect(new URL(allowedBase, req.url));
  }

  // "/" is public — show landing page for unauthenticated visitors
  if (pathname === "/") return NextResponse.next();

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Component gallery: development builds only (the page itself 404s in production).
  if (pathname.startsWith("/dev/") && process.env.NODE_ENV !== "production") {
    return NextResponse.next();
  }

  if (isWorkspacePath(pathname)) {
    if (token || req.cookies.get("refresh_token")?.value) return NextResponse.next();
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

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|public).*)"],
};
