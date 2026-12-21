/**
 * Session mapping (FRONTEND_ARCHITECTURE §5.1, FRONTEND_API_INTEGRATION_MAP §15.1).
 *
 * Maps the `GET auth/me/` session bootstrap (FBG-001, shipped in backend
 * session 46) to the frontend `Session`. Memberships are flat rows, primary
 * first; suspended/inactive organizations are not returned by the backend.
 *
 * The bootstrap has no `has_agent_profile`, so the caller passes the result of
 * the `agents/me/` probe (it gates "AP" matrix cells such as own availability).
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

/** Only boolean values; anything else is dropped (missing key = unknown). */
function flags(v: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const [k, value] of Object.entries(obj(v) ?? {})) if (typeof value === "boolean") out[k] = value;
  return out;
}

function mapMembership(raw: unknown, index: number): Membership | null {
  const m = obj(raw);
  const id = str(m?.organization_id);
  const role = m?.role;
  if (!m || !id || !(ORG_ROLES as readonly unknown[]).includes(role)) return null;
  return {
    organization: {
      id,
      name: str(m.organization_name) ?? "",
      slug: str(m.organization_slug),
      type: str(m.org_type),
      market: str(m.market) ?? str(m.country),
    },
    role: role as OrgRole,
    employmentType: str(m.employment_type),
    isPrimary: bool(m.is_primary) ?? index === 0,
    features: flags(m.features),
  };
}

export type SessionInputs = {
  /** `GET auth/me/` body. */
  me: Json;
  /** Whether `GET agents/me/` found an agent profile. */
  hasAgentProfile?: boolean;
};

export function composeSession({ me, hasAgentProfile = false }: SessionInputs): Session {
  const type = accountType(me.role);
  const memberships = arr(me.memberships)
    .map(mapMembership)
    .filter((m): m is Membership => m !== null);
  const activeId = str(me.active_organization_id);
  return {
    user: {
      id: str(me.id) ?? "",
      name: str(me.name) ?? "",
      phone: str(me.phone) ?? "",
      email: str(me.email) ?? null,
      accountType: type,
    },
    // Only admin accounts carry a platform role; elsewhere the field is ignored.
    platformRole: type === "admin" ? platformRole(me.platform_role) : null,
    mfaEnabled: bool(me.mfa_enabled),
    mfaRequired: bool(me.mfa_required),
    locale: str(me.locale) || null,
    timeZone: str(me.effective_time_zone) || str(me.time_zone) || null,
    savedTimeZone: str(me.time_zone) || null,
    hasAgentProfile,
    memberships,
    activeOrganizationId: activeId && memberships.some((m) => m.organization.id === activeId) ? activeId : null,
    moderatedMarkets: arr(me.moderator_markets).map(str).filter((s): s is string => !!s),
    isGlobalModerator: bool(me.is_global_moderator) ?? false,
    features: flags(me.features),
  };
}
