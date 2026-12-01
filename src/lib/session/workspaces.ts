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
  if (session.user.accountType === "admin" && session.platformRole) out.push({ kind: "admin", path: "/admin" });
  if (out.length === 0 && session.user.accountType === "client") out.push({ kind: "client", path: "/client" });
  return out;
}

/**
 * Where to go after sign-in. A safe same-origin `next` wins when given;
 * platform staff land in the console; members in their primary org.
 */
export function homePathFor(session: Session, next?: string | null): string {
  if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")) return next;
  const workspaces = workspacesFor(session);
  const admin = workspaces.find((w) => w.kind === "admin");
  if (admin) return admin.path;
  return workspaces[0]?.path ?? "/403";
}
