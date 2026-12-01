/**
 * Test fixtures shared across suites.
 */
import type { AccountType, OrgRole, PlatformRole, Session } from "@/lib/session/types";

export const TEST_ORG_ID = "11111111-2222-4333-8444-555555555555";
export const OTHER_ORG_ID = "99999999-2222-4333-8444-555555555555";

export type SessionOptions = {
  account?: AccountType;
  role?: OrgRole;
  orgId?: string;
  orgName?: string;
  platformRole?: PlatformRole | null;
  markets?: string[];
  agentProfile?: boolean;
  features?: Record<string, boolean>;
  suspended?: boolean;
};

/** A bootstrap-shaped session; one membership when `role` is given. */
export function makeSession(opts: SessionOptions = {}): Session {
  return {
    user: { id: "user-1", name: "Test User", phone: "+923001234567", accountType: opts.account ?? "developer" },
    platformRole: opts.platformRole ?? null,
    hasAgentProfile: opts.agentProfile ?? false,
    memberships: opts.role
      ? [
          {
            organization: { id: opts.orgId ?? TEST_ORG_ID, name: opts.orgName ?? "Acme Realty", isSuspended: opts.suspended ?? false },
            role: opts.role,
            isPrimary: true,
          },
        ]
      : [],
    moderatedMarkets: opts.markets ?? [],
    isGlobalModerator: false,
    features: opts.features ?? {},
    source: "bootstrap",
  };
}
