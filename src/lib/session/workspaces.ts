/**
 * Workspace entry and post-login destination (FRONTEND_ARCHITECTURE §4.2,
 * ROLE_AND_PERMISSION_MATRIX §3). Computed client-side from the session — the
 * edge proxy no longer decides destinations from the legacy `user_role` cookie.
 */
import { moderationScope } from "@/lib/permissions/capabilities";
import type { Session } from "./types";

export type Workspace =
  | { kind: "org"; orgId: string; name: string; path: string }
  | { kind: "personal"; path: "/w/me" }
  | { kind: "moderation"; path: "/moderation" }
  | { kind: "admin"; path: "/admin" }
  | { kind: "client"; path: "/client" };

/** Every workspace the user can enter, in profile-menu order. */
export function workspacesFor(session: Session): Workspace[] {
  const out: Workspace[] = [];
  const memberships = [...session.memberships]
    .filter((m) => !m.organization.isSuspended)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  for (const m of memberships) {
    out.push({ kind: "org", orgId: m.organization.id, name: m.organization.name, path: `/w/${m.organization.id}` });
  }
  if (session.user.accountType === "agent" && session.memberships.length === 0) {
    out.push({ kind: "personal", path: "/w/me" });
  }
  const scope = moderationScope(session);
  if (scope === "*" || scope.length > 0) out.push({ kind: "moderation", path: "/moderation" });
  // Every admin account. One without a platform role lands on the console's "no platform role" page,
  // which says to ask a super admin (SEC-ADM-001; it has no access, KI-FE-109 fixed).
  if (session.user.accountType === "admin") out.push({ kind: "admin", path: "/admin" });
  if (out.length === 0 && session.user.accountType === "client") out.push({ kind: "client", path: "/client" });
  return out;
}

const NEXT_BASE = "https://next.invalid";
// Tabs and newlines are dropped by the URL parser, so `/\t/evil.example` becomes `//evil.example` (KI-FE-128).
const CONTROL_CHAR = /[\u0000-\u001F\u007F]/;

/**
 * Same-origin path only, decided the way the browser will read it (WHATWG URL parsing): `//host`, `/\host`
 * and control-character tricks resolve to another site and are refused; so is the login page.
 */
export function safeNext(next?: string | null): string | null {
  if (!next || !next.startsWith("/") || CONTROL_CHAR.test(next)) return null;
  let url: URL;
  try {
    url = new URL(next, NEXT_BASE);
  } catch {
    return null;
  }
  if (url.origin !== NEXT_BASE || next.startsWith("//") || next.startsWith("/\\") || url.pathname.startsWith("/login")) return null;
  return next;
}

/**
 * Where to go after sign-in. A safe same-origin `next` wins when given;
 * platform staff land in the console; members in their primary org.
 */
export function homePathFor(session: Session, next?: string | null): string {
  const safe = safeNext(next);
  if (safe) return safe;
  const workspaces = workspacesFor(session);
  const admin = workspaces.find((w) => w.kind === "admin");
  if (admin) return admin.path;
  return workspaces[0]?.path ?? "/403";
}

/** Workspaces that have screens today. `/w/me` doesn't exist yet; `/moderation` since FE-MOD-001, `/client` since FE-PUB-004. */
const BUILT: ReadonlyArray<Workspace["kind"]> = ["org", "admin", "moderation", "client"];

/**
 * Post-login destination during the migration (FE-AUTH-001, owner decision
 * session 6): a safe `next`; else the admin console or the primary
 * organization's /w workspace; else the legacy dashboard for the account type
 * (solo agents, clients, moderators — their workspaces aren't built yet).
 */
export function loginDestination(session: Session | null, legacyHome: string, next?: string | null): string {
  const safe = safeNext(next);
  if (safe) return safe;
  const built = session ? workspacesFor(session).filter((w) => BUILT.includes(w.kind)) : [];
  return (built.find((w) => w.kind === "admin") ?? built[0])?.path ?? legacyHome;
}

/** The first organization workspace, for legacy → /w redirects. */
export function primaryOrgId(session: Session | null): string | null {
  const org = session ? workspacesFor(session).find((w) => w.kind === "org") : undefined;
  return org && org.kind === "org" ? org.orgId : null;
}
