/**
 * Capability computation (FRONTEND_ARCHITECTURE §5.2).
 *
 *   1. platform staff  → PLATFORM_MATRIX by platform_role
 *   2. moderators      → MOD_MATRIX (market moderators: own markets only)
 *   3. organization    → ORG_MATRIX by membership role in the route's org
 *                        (or "solo" in personal mode /w/me)
 *   4. feature flags   → remove flag-gated capabilities whose flag is off
 *                        (the route org's flags, else the platform's)
 *
 * The account-type narrowing for FBG-002/005/009/037/049 was removed when
 * backend session 46 made `/w` requests scope by the membership role in the
 * `X-Organization-ID` organization (apps/core/scope.py). FBG-062 (viewers' board)
 * was settled in the matrix instead: viewers get totals only.
 *
 * Components never check role names; they call `useCan(cap)` / `<Can>`.
 */
import type { OrgRole, PlatformRole, Session, WorkspaceOrgId } from "@/lib/session/types";
import {
  CAPABILITY_FLAGS,
  MOD_COLUMNS,
  MOD_MATRIX,
  ORG_COLUMNS,
  ORG_MATRIX,
  PLATFORM_COLUMNS,
  PLATFORM_MATRIX,
  type Capability,
  type Cell,
  type OrgColumn,
} from "./matrix";

export type CapabilityContext = {
  /** Route org: UUID in /w/[orgId], "me" for personal mode, null outside WS-ORG. */
  orgId?: WorkspaceOrgId | null;
};

/** Effective flags: the route organization's (org override, else platform), else the platform's. */
function flagsFor(session: Session, orgId: WorkspaceOrgId | null | undefined): Record<string, boolean> {
  const membership = orgId && orgId !== "me" ? session.memberships.find((m) => m.organization.id === orgId) : undefined;
  return { ...session.features, ...membership?.features };
}

function orgColumnFor(role: OrgRole): OrgColumn {
  // Freelance agents share the agent column (doc header "AGT/FRL").
  return role === "freelance_agent" ? "agent" : role;
}

function grant(cell: Cell, session: Session, cap: Capability, features: Record<string, boolean>): boolean {
  switch (cell) {
    case "Y":
    case "M":
      return true;
    case "AP":
      return session.hasAgentProfile;
    case "F": {
      const flag = CAPABILITY_FLAGS[cap];
      return flag ? features[flag] === true : false;
    }
    default:
      return false;
  }
}

function addFromMatrix(
  out: Set<Capability>,
  matrix: Record<string, readonly Cell[]>,
  columns: readonly string[],
  column: string,
  session: Session,
  features: Record<string, boolean>,
): void {
  const index = columns.indexOf(column);
  if (index < 0) return;
  for (const [cap, cells] of Object.entries(matrix)) {
    const cell = cells[index];
    if (cell && grant(cell, session, cap as Capability, features)) out.add(cap as Capability);
  }
}

/** Resolve which org column applies for the route, or null when the user has no access. */
export function orgColumnForRoute(session: Session, orgId: WorkspaceOrgId | null | undefined): OrgColumn | null {
  if (orgId == null) return null;
  if (orgId === "me") {
    // Personal mode: independent agents with no active membership (R-SOLO, OD-FE-1).
    return session.user.accountType === "agent" && session.memberships.length === 0 ? "solo" : null;
  }
  const membership = session.memberships.find((m) => m.organization.id === orgId);
  if (!membership || membership.organization.isSuspended) return null;
  return orgColumnFor(membership.role);
}

/**
 * The platform column that applies to this person, or null for anyone who isn't platform staff.
 * An admin account with **no** platform role is a legacy full admin: the backend still lets it
 * through every `platform_roles(...)` check (apps/core/permissions.py, FBG-038 follow-up), so the
 * console treats it as a super admin and says so (KI-FE-109). Endpoints that check one exact role
 * (`IsAIAdmin`, `IsOpsAdmin`, …) refuse it; screens hide what they're refused.
 */
export function platformColumn(session: Session): PlatformRole | null {
  if (session.user.accountType !== "admin") return null;
  return session.platformRole ?? "super_admin";
}

export function capabilitiesFor(session: Session, ctx: CapabilityContext = {}): Set<Capability> {
  const caps = new Set<Capability>();
  const features = flagsFor(session, ctx.orgId);

  // 1. Platform staff
  const platform = platformColumn(session);
  if (platform) addFromMatrix(caps, PLATFORM_MATRIX, PLATFORM_COLUMNS, platform, session, features);

  // 2. Moderation: global moderators by platform role; market moderators by rows.
  const role = session.user.accountType === "admin" ? session.platformRole : null;
  if (role && (MOD_COLUMNS as readonly string[]).includes(role)) {
    addFromMatrix(caps, MOD_MATRIX, MOD_COLUMNS, role, session, features);
  } else if (session.moderatedMarkets.length > 0) {
    addFromMatrix(caps, MOD_MATRIX, MOD_COLUMNS, "market_moderator", session, features);
  }

  // 3. Organization (only inside WS-ORG)
  const column = orgColumnForRoute(session, ctx.orgId);
  if (column) addFromMatrix(caps, ORG_MATRIX, ORG_COLUMNS, column, session, features);

  // 4. Feature flags explicitly off (unknown flags keep "Y" capabilities visible;
  //    a 403 feature_disabled then hides the entry point).
  for (const [cap, flag] of Object.entries(CAPABILITY_FLAGS)) {
    if (features[flag] === false) caps.delete(cap as Capability);
  }
  return caps;
}

/** Markets a user may moderate; "*" for global moderators. */
export function moderationScope(session: Session): string[] | "*" {
  const role = session.user.accountType === "admin" ? session.platformRole : null;
  if (role && (MOD_COLUMNS as readonly string[]).includes(role)) return "*";
  return session.moderatedMarkets;
}
