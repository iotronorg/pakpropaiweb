/**
 * Session model used for routing and capability computation
 * (FRONTEND_ARCHITECTURE §5.1, FRONTEND_API_INTEGRATION_MAP §15.1).
 *
 * Mapped from the `GET auth/me/` session bootstrap (FBG-001, shipped in backend
 * session 46) by lib/session/adapter.ts.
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
  slug?: string;
  type?: string;
  market?: string;
  /** The backend leaves suspended organizations out of the bootstrap; kept for fixtures and guards. */
  isSuspended?: boolean;
};

export type Membership = {
  organization: SessionOrganization;
  role: OrgRole;
  employmentType?: string;
  isPrimary: boolean;
  /** The organization's effective feature flags (org override, else platform). */
  features?: Record<string, boolean>;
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
  mfaRequired?: boolean;
  /** Saved preference (`en`/`ur`/`ar`), null when unset. */
  locale?: string | null;
  /**
   * Zone to display dates in: the saved one, else the market's
   * (`effective_time_zone`, the zone the backend uses for "today"). null → browser.
   */
  timeZone?: string | null;
  /** Saved IANA time zone preference (`time_zone`), null when unset. */
  savedTimeZone?: string | null;
  hasAgentProfile: boolean;
  /** Active memberships, primary first. */
  memberships: Membership[];
  /** The organization the backend acts for without `X-Organization-ID`. */
  activeOrganizationId?: string | null;
  /** Markets this user moderates (`moderator_markets`). */
  moderatedMarkets: string[];
  isGlobalModerator: boolean;
  /** Platform feature flags; missing key = unknown. Org flags live on the membership. */
  features: Record<string, boolean>;
};

/**
 * `/w/[orgId]` value: an organization UUID. There is no personal mode: an agent always works in an
 * organization, their own one-person organization when they have no agency (FBG-011, UX-AUD-004).
 */
export type WorkspaceOrgId = string;
