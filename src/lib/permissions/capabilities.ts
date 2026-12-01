/**
 * Capability computation (FRONTEND_ARCHITECTURE §5.2).
 *
 *   1. platform staff  → PLATFORM_MATRIX by platform_role
 *   2. moderators      → MOD_MATRIX (market moderators: own markets only)
 *   3. organization    → ORG_MATRIX by membership role in the route's org
 *                        (or "solo" in personal mode /w/me)
 *   4. backend gaps    → remove capabilities the backend refuses today
 *   5. feature flags   → remove flag-gated capabilities whose flag is off
 *
 * Components never check role names; they call `useCan(cap)` / `<Can>`.
 */
import type { OrgRole, Session, WorkspaceOrgId } from "@/lib/session/types";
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

/**
 * Backend gaps that still change what the server allows (FRONTEND_BACKEND_GAP_ANALYSIS).
 * Remove an ID when the backend ships the fix and the matrix tests confirm it.
 */
export type GapId = "FBG-002" | "FBG-005" | "FBG-009" | "FBG-037" | "FBG-049";
export const OPEN_BACKEND_GAPS: ReadonlySet<GapId> = new Set<GapId>(["FBG-002", "FBG-005", "FBG-009", "FBG-037", "FBG-049"]);

export type CapabilityContext = {
  /** Route org: UUID in /w/[orgId], "me" for personal mode, null outside WS-ORG. */
  orgId?: WorkspaceOrgId | null;
  openGaps?: ReadonlySet<GapId>;
};

function orgColumnFor(role: OrgRole): OrgColumn {
  // Freelance agents share the agent column (doc header "AGT/FRL").
  return role === "freelance_agent" ? "agent" : role;
}

function grant(cell: Cell, session: Session, cap: Capability): boolean {
  switch (cell) {
    case "Y":
    case "M":
      return true;
    case "AP":
      return session.hasAgentProfile;
    case "F": {
      const flag = CAPABILITY_FLAGS[cap];
      return flag ? session.features[flag] === true : false;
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
): void {
  const index = columns.indexOf(column);
  if (index < 0) return;
  for (const [cap, cells] of Object.entries(matrix)) {
    const cell = cells[index];
    if (cell && grant(cell, session, cap as Capability)) out.add(cap as Capability);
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
 * Today the backend decides some scopes by the legacy account type
 * (ROLE_AND_PERMISSION_MATRIX §6). Narrow capabilities to what it allows.
 */
function applyBackendGaps(caps: Set<Capability>, session: Session, column: OrgColumn | null, gaps: ReadonlySet<GapId>): void {
  const account = session.user.accountType;
  const isStaffColumn = column === "owner" || column === "org_admin" || column === "team_manager" || column === "sales_manager" || column === "crm_operator";

  // FBG-002: LeadViewSet scopes developer → org, agent → assigned, others → none.
  if (gaps.has("FBG-002") && isStaffColumn && account !== "developer" && account !== "admin") {
    caps.delete("leads.view_all");
    if (account === "agent") caps.add("leads.view_assigned");
    else {
      caps.delete("leads.create");
      caps.delete("leads.edit");
      caps.delete("leads.assign");
      caps.delete("leads.merge");
    }
  }
  // FBG-002: contacts first gate is User.role ∈ (admin, agent, developer).
  // The pipeline board reads through LeadViewSet's queryset, so it is empty for
  // anyone else; appointments use the same legacy split (developer → org,
  // agent → own, others → refused).
  if (gaps.has("FBG-002") && account !== "admin" && account !== "agent" && account !== "developer") {
    caps.delete("contacts.view");
    caps.delete("pipeline.view");
    caps.delete("pipeline.move");
    caps.delete("calendar.view_all");
    caps.delete("calendar.view_own");
  }
  if (gaps.has("FBG-002") && isStaffColumn && account === "agent" && caps.delete("calendar.view_all")) {
    caps.add("calendar.view_own");
  }
  // FBG-005: WhatsApp history & take-control scope by User.role.
  if (gaps.has("FBG-005") && isStaffColumn && account !== "developer" && account !== "admin") {
    caps.delete("inbox.view_all");
    if (account === "agent") caps.add("inbox.view_assigned");
  }
  if (gaps.has("FBG-005") && account !== "agent" && account !== "developer" && account !== "admin") {
    caps.delete("inbox.take_control");
  }
  // FBG-009: org dashboard and org reports are owner/org_admin only today.
  if (gaps.has("FBG-009") && column !== "owner" && column !== "org_admin") {
    caps.delete("dashboard.org");
    caps.delete("reports.view_org");
    // organizations/me/ai-stats/ and ai/token-budget/ resolve the org via get_admin_org.
    caps.delete("ai.usage_view");
  }
  // FBG-049: properties/ scopes developer/agent accounts to their (single) org and
  // shows everyone else the public market (admins: every org). In /w that would be
  // another org's inventory presented as this org's, so the screen is hidden.
  if (gaps.has("FBG-049") && account !== "developer" && account !== "agent") {
    caps.delete("listings.view_org");
    caps.delete("listings.manage_org");
    caps.delete("listings.manage_own");
    caps.delete("listings.request_verification");
    caps.delete("listings.ai_assist");
  }
  // FBG-037: member roster readable by owner/org_admin only.
  if (gaps.has("FBG-037") && column !== "owner" && column !== "org_admin") {
    caps.delete("team.view");
  }
}

export function capabilitiesFor(session: Session, ctx: CapabilityContext = {}): Set<Capability> {
  const caps = new Set<Capability>();
  const gaps = ctx.openGaps ?? OPEN_BACKEND_GAPS;

  // 1. Platform staff
  if (session.user.accountType === "admin" && session.platformRole) {
    addFromMatrix(caps, PLATFORM_MATRIX, PLATFORM_COLUMNS, session.platformRole, session);
  }

  // 2. Moderation: global moderators by platform role; market moderators by rows.
  const role = session.user.accountType === "admin" ? session.platformRole : null;
  if (role && (MOD_COLUMNS as readonly string[]).includes(role)) {
    addFromMatrix(caps, MOD_MATRIX, MOD_COLUMNS, role, session);
  } else if (session.moderatedMarkets.length > 0) {
    addFromMatrix(caps, MOD_MATRIX, MOD_COLUMNS, "market_moderator", session);
  }

  // 3. Organization (only inside WS-ORG)
  const column = orgColumnForRoute(session, ctx.orgId);
  if (column) addFromMatrix(caps, ORG_MATRIX, ORG_COLUMNS, column, session);

  // 4. Backend gaps
  if (column) applyBackendGaps(caps, session, column, gaps);

  // 5. Feature flags explicitly off (unknown flags keep "Y" capabilities visible;
  //    a 403 feature_disabled then hides the entry point).
  for (const [cap, flag] of Object.entries(CAPABILITY_FLAGS)) {
    if (session.features[flag] === false) caps.delete(cap as Capability);
  }
  return caps;
}

/** Markets a user may moderate; "*" for global moderators. */
export function moderationScope(session: Session): string[] | "*" {
  const role = session.user.accountType === "admin" ? session.platformRole : null;
  if (role && (MOD_COLUMNS as readonly string[]).includes(role)) return "*";
  return session.moderatedMarkets;
}
