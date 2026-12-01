/**
 * Session composition (FRONTEND_ARCHITECTURE §5.1).
 *
 * When `GET auth/me/` carries the FBG-001 bootstrap fields, they are mapped
 * directly (`source: "bootstrap"`). Until then a TEMPORARY adapter composes a
 * session from what exists today (`source: "adapter"`):
 *
 *   field            temporary source                         limitation
 *   user basics      auth/me/                                 —
 *   platform role    auth/me/ platform_role if present,       admin → super_admin in the UI;
 *                    else assumed super_admin for role=admin  server still enforces (403s)
 *   memberships      organizations/ (developer: owned orgs    other member roles cannot see
 *                    → owner), agents/me/ organization        their orgs — BLOCKING for launch
 *                    (→ agent)
 *   moderated mkts   none                                     moderation hidden for non-admins
 *   feature flags    none                                     flag-gated items rely on 403s
 */
import type { AccountType, Membership, OrgRole, PlatformRole, Session } from "./types";

const ACCOUNT_TYPES: readonly AccountType[] = ["client", "agent", "developer", "admin"];
const PLATFORM_ROLES: readonly PlatformRole[] = ["super_admin", "ops_admin", "ai_admin", "compliance_admin", "billing_admin", "support_admin"];
const ORG_ROLES: readonly OrgRole[] = ["owner", "org_admin", "team_manager", "sales_manager", "crm_operator", "agent", "freelance_agent", "viewer"];

type Json = Record<string, unknown>;

const str = (v: unknown): string | undefined => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);
const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : undefined);
const obj = (v: unknown): Json | undefined => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function accountType(v: unknown): AccountType {
  return (ACCOUNT_TYPES as readonly unknown[]).includes(v) ? (v as AccountType) : "client";
}

function platformRole(v: unknown): PlatformRole | null {
  return (PLATFORM_ROLES as readonly unknown[]).includes(v) ? (v as PlatformRole) : null;
}

function mapBootstrapMembership(raw: unknown, index: number): Membership | null {
  const m = obj(raw);
  const org = obj(m?.organization);
  const id = str(org?.id);
  const role = m?.role;
  if (!m || !org || !id || !(ORG_ROLES as readonly unknown[]).includes(role)) return null;
  return {
    organization: {
      id,
      name: str(org.name) ?? "",
      type: str(org.type),
      market: str(org.market),
      logoUrl: str(org.logo_url) ?? null,
      operationalMode: str(org.operational_mode),
      isSuspended: bool(org.is_suspended) ?? false,
    },
    role: role as OrgRole,
    employmentType: str(m.employment_type),
    isPrimary: bool(m.is_primary) ?? index === 0,
  };
}

export type AdapterInputs = {
  /** `GET auth/me/` body. */
  me: Json;
  /** `GET organizations/` results (developer accounts: owned orgs). */
  organizations?: Json[] | null;
  /** `GET agents/me/` body, or null when the user has no agent profile. */
  agentProfile?: Json | null;
};

export function composeSession({ me, organizations, agentProfile }: AdapterInputs): Session {
  const type = accountType(me.role);
  const user = {
    id: str(me.id) ?? "",
    name: str(me.name) ?? "",
    phone: str(me.phone) ?? "",
    email: str(me.email) ?? null,
    accountType: type,
  };

  // FBG-001 shipped: the bootstrap is authoritative.
  if (Array.isArray(me.memberships)) {
    const features: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(obj(me.features) ?? {})) if (typeof v === "boolean") features[k] = v;
    return {
      user,
      platformRole: type === "admin" ? platformRole(me.platform_role) : null,
      mfaEnabled: bool(me.mfa_enabled),
      locale: str(me.locale) ?? null,
      timeZone: str(me.time_zone) ?? null,
      hasAgentProfile: bool(me.has_agent_profile) ?? false,
      memberships: arr(me.memberships).map(mapBootstrapMembership).filter((m): m is Membership => m !== null),
      moderatedMarkets: arr(me.moderated_markets).map(str).filter((s): s is string => !!s),
      isGlobalModerator: bool(me.is_global_moderator) ?? false,
      pendingInvites: typeof me.pending_invites === "number" ? me.pending_invites : undefined,
      features,
      source: "bootstrap",
    };
  }

  // Temporary adapter.
  const memberships: Membership[] = [];
  if (type === "developer") {
    for (const org of organizations ?? []) {
      const id = str(org.id);
      if (!id) continue;
      memberships.push({
        organization: {
          id,
          name: str(org.name) ?? "",
          type: str(org.org_type),
          market: str(org.country),
          isSuspended: bool(org.is_active) === false,
        },
        role: "owner",
        isPrimary: memberships.length === 0,
      });
    }
  }
  const agentOrgId = str(agentProfile?.organization);
  if (agentProfile && agentOrgId && !memberships.some((m) => m.organization.id === agentOrgId)) {
    memberships.push({
      organization: { id: agentOrgId, name: str(agentProfile.organization_name) ?? "" },
      role: str(agentProfile.employment_type) === "freelance" ? "freelance_agent" : "agent",
      isPrimary: memberships.length === 0,
    });
  }

  return {
    user,
    platformRole: type === "admin" ? platformRole(me.platform_role) ?? "super_admin" : null,
    hasAgentProfile: !!agentProfile,
    memberships,
    moderatedMarkets: [],
    isGlobalModerator: false,
    features: {},
    source: "adapter",
  };
}
