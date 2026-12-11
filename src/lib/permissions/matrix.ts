/**
 * Capability matrix — code mirror of ROLE_AND_PERMISSION_MATRIX.md §4.
 *
 * This is the PRODUCT rule (what each role should be able to do). Known backend
 * gaps that make the server refuse some of these today are applied afterwards in
 * capabilities.ts (`applyBackendGaps`), so the UI never offers an action the
 * backend would refuse (matrix rule, top of the doc).
 *
 * `src/__tests__/permissions-matrix.test.ts` parses the markdown tables and fails
 * when this file and the document disagree.
 */

/* ── Cell values ─────────────────────────────────────────────────────────── */
/** Y granted (possibly scoped to own/assigned records) · N not granted ·
 *  AP granted only when the user has an agent profile · F granted only when the
 *  capability's feature flag is on · M granted for the moderator's own markets. */
export type Cell = "Y" | "N" | "AP" | "F" | "M";

/* ── 4.1 Organization workspace ──────────────────────────────────────────── */
export const ORG_COLUMNS = ["owner", "org_admin", "team_manager", "sales_manager", "crm_operator", "agent", "viewer", "solo"] as const;
export type OrgColumn = (typeof ORG_COLUMNS)[number];

//                                   OWN   OAD   TMG   SMG   CRM   AGT   VWR   SOLO
export const ORG_MATRIX = {
  "org.view":                       ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N"],
  "dashboard.org":                  ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "Y",  "N"],
  "dashboard.self":                 ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "inbox.view_all":                 ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"],
  "inbox.view_assigned":            ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "inbox.take_control":             ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "Y"],
  "leads.view_all":                 ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"],
  "leads.view_assigned":            ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "leads.edit":                     ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "Y"],
  "leads.create":                   ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "Y"],
  "leads.assign":                   ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"],
  "leads.merge":                    ["Y",  "Y",  "Y",  "N",  "Y",  "N",  "N",  "N"],
  "pipeline.view":                  ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N"], // viewer: totals only (FBG-062 decision)
  "pipeline.move":                  ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N"],
  "pipeline.configure":             ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "routing.view":                   ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"],
  "routing.configure":              ["Y",  "Y",  "Y",  "N",  "N",  "N",  "N",  "N"],
  "contacts.view":                  ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N"],
  "tasks.view_all":                 ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"],
  "tasks.view_own":                 ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "N"],
  "tasks.edit":                     ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N"],
  "offers.view_all":                ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N"],
  "offers.manage":                  ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N"],
  "calendar.view_all":              ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"],
  "calendar.view_own":              ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "calendar.manage_own":            ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "availability.manage_own":        ["AP", "AP", "AP", "AP", "N",  "Y",  "N",  "Y"],
  "profile.manage_own":             ["AP", "AP", "AP", "AP", "AP", "Y",  "N",  "Y"],
  "listings.view_org":              ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N"],
  "listings.manage_org":            ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "listings.manage_own":            ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "Y"],
  "listings.ai_assist":             ["Y",  "Y",  "Y",  "Y",  "Y",  "Y",  "N",  "Y"],
  "listings.request_verification":  ["Y",  "Y",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "reports.view_self":              ["N",  "N",  "N",  "N",  "N",  "Y",  "N",  "Y"],
  "reports.view_org":               ["Y",  "Y",  "Y",  "Y",  "N",  "N",  "Y",  "N"],
  "reports.generate":               ["Y",  "Y",  "Y",  "Y",  "N",  "N",  "Y",  "N"],
  "team.view":                      ["Y",  "Y",  "Y",  "Y",  "Y",  "N",  "N",  "N"], // v1.1: viewer — (KI-FE-021)
  "team.manage":                    ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "team.transfer_ownership":        ["Y",  "N",  "N",  "N",  "N",  "N",  "N",  "N"],
  "campaigns.manage":               ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "ai.configure":                   ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "ai.usage_view":                  ["Y",  "Y",  "N",  "N",  "N",  "N",  "Y",  "N"],
  "org.settings":                   ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "whatsapp.configure":             ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "billing.manage":                 ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "api_keys.manage":                ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "integrations.manage":            ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "compliance.org_view":            ["Y",  "Y",  "N",  "N",  "N",  "N",  "N",  "N"],
  "frozen.deal_lock":               ["F",  "F",  "F",  "F",  "N",  "F",  "N",  "F"],
  "frozen.voice":                   ["F",  "F",  "F",  "F",  "N",  "F",  "N",  "F"],
  "frozen.marketplace":             ["F",  "F",  "F",  "F",  "N",  "F",  "N",  "F"],
} as const satisfies Record<string, readonly Cell[]>;

export type OrgCapability = keyof typeof ORG_MATRIX;

/* ── 4.2 Moderation ──────────────────────────────────────────────────────── */
export const MOD_COLUMNS = ["market_moderator", "super_admin", "ops_admin", "compliance_admin"] as const;

//                                   R-MOD R-SA  R-OPS R-CMP
export const MOD_MATRIX = {
  "moderation.listings":            ["M",  "Y",  "Y",  "Y"],
  "moderation.appeals":             ["M",  "Y",  "Y",  "Y"],
  "moderation.duplicates":          ["N",  "Y",  "Y",  "Y"],
  "moderation.thread_reports":      ["N",  "Y",  "Y",  "Y"],
} as const satisfies Record<string, readonly Cell[]>;

export type ModerationCapability = keyof typeof MOD_MATRIX;

/* ── 4.3 Platform ────────────────────────────────────────────────────────── */
export const PLATFORM_COLUMNS = ["super_admin", "ops_admin", "ai_admin", "compliance_admin", "billing_admin", "support_admin"] as const;

//                                   SA    OPS   AIA   CMP   BIL   SUP
export const PLATFORM_MATRIX = {
  "admin.overview":                 ["Y",  "Y",  "Y",  "Y",  "Y",  "Y"],
  "admin.users.read":               ["Y",  "Y",  "N",  "Y",  "N",  "Y"],
  "admin.users.write":              ["Y",  "Y",  "N",  "N",  "N",  "N"],
  "admin.platform_roles":           ["Y",  "N",  "N",  "N",  "N",  "N"],
  "admin.orgs.read":                ["Y",  "Y",  "N",  "Y",  "Y",  "Y"],
  "admin.orgs.write":               ["Y",  "Y",  "N",  "N",  "N",  "N"],
  "admin.agents.approve":           ["Y",  "Y",  "N",  "N",  "N",  "N"],
  "admin.listings.lifecycle":       ["Y",  "Y",  "N",  "N",  "N",  "N"],
  "admin.verification":             ["Y",  "Y",  "N",  "Y",  "N",  "N"],
  "admin.fraud":                    ["Y",  "Y",  "N",  "Y",  "N",  "N"],
  "admin.ai.ops":                   ["Y",  "N",  "Y",  "N",  "N",  "N"],
  "admin.ai.kill_switch":           ["Y",  "Y",  "Y",  "N",  "N",  "N"],
  "admin.ai.costs":                 ["Y",  "Y",  "Y",  "N",  "Y",  "N"],
  "admin.compliance":               ["Y",  "N",  "N",  "Y",  "N",  "N"],
  "admin.audit":                    ["Y",  "Y",  "N",  "Y",  "N",  "N"],
  "admin.system":                   ["Y",  "Y",  "N",  "N",  "N",  "N"],
  "admin.billing":                  ["Y",  "N",  "N",  "N",  "Y",  "N"],
  "admin.reports":                  ["Y",  "Y",  "N",  "N",  "Y",  "N"],
} as const satisfies Record<string, readonly Cell[]>;

export type PlatformCapability = keyof typeof PLATFORM_MATRIX;

export type Capability = OrgCapability | ModerationCapability | PlatformCapability;

/** Feature flag required by `F` cells and by flag-gated capabilities.
 *  Names verified against backend `FeatureEnabled(...)` usage @ 0dc22d9. */
export const CAPABILITY_FLAGS: Partial<Record<Capability, string>> = {
  "frozen.deal_lock": "feature_deal_lock",
  "frozen.voice": "feature_voice_calls",
  "frozen.marketplace": "feature_syndication",
  "listings.ai_assist": "feature_listing_assistant",
};
