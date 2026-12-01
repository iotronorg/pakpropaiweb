/**
 * Session model used for routing and capability computation
 * (FRONTEND_ARCHITECTURE §5.1, FRONTEND_API_INTEGRATION_MAP §15.1).
 *
 * The shape follows the PROPOSED `GET auth/me/` bootstrap (FBG-001). Until the
 * backend ships it, `source: "adapter"` sessions are composed from what exists
 * (lib/session/adapter.ts) and are incomplete for non-owner members.
 */

/** Legacy coarse account type, `User.role`. */
export type AccountType = "client" | "agent" | "developer" | "admin";

/** `User.platform_role` — only when account type is `admin`. */
export type PlatformRole =
  | "super_admin"
  | "ops_admin"
  | "ai_admin"
  | "compliance_admin"
  | "billing_admin"
  | "support_admin";

/** `OrganizationMembership.role`. */
export type OrgRole =
  | "owner"
  | "org_admin"
  | "team_manager"
  | "sales_manager"
  | "crm_operator"
  | "agent"
  | "freelance_agent"
  | "viewer";

export type SessionOrganization = {
  id: string;
  name: string;
  type?: string;
  market?: string;
  logoUrl?: string | null;
  operationalMode?: string;
  isSuspended?: boolean;
};

export type Membership = {
  organization: SessionOrganization;
  role: OrgRole;
  employmentType?: string;
  isPrimary: boolean;
};

export type SessionUser = {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  accountType: AccountType;
};

export type Session = {
  user: SessionUser;
  platformRole: PlatformRole | null;
  mfaEnabled?: boolean;
  locale?: string | null;
  timeZone?: string | null;
  hasAgentProfile: boolean;
  memberships: Membership[];
  moderatedMarkets: string[];
  isGlobalModerator: boolean;
  pendingInvites?: number;
  /** Effective feature flags; missing key = unknown. */
  features: Record<string, boolean>;
  /** "bootstrap" = FBG-001 endpoint; "adapter" = temporary composition. */
  source: "bootstrap" | "adapter";
};

/** `/w/[orgId]` value: organization UUID or personal mode. */
export type WorkspaceOrgId = string | "me";
