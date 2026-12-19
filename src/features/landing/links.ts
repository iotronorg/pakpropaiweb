/**
 * Every help-centre link on the landing page (UX-LND-003), in one place so a test can check each one
 * opens a real guide and heading (`src/__tests__/landing-pricing.test.tsx`).
 */
export const TOUR_GUIDES = {
  inbox: "/docs/agent-guide#conversations-inbox",
  lead: "/docs/agent-guide#leads",
  pipeline: "/docs/agent-guide#pipeline",
  calendar: "/docs/agent-guide#viewings-calendar",
  routing: "/docs/organization-admin-guide#routing-rules",
  analytics: "/docs/manager-guide#analytics-team-and-sales-managers",
} as const;

export const ROLE_GUIDES = {
  owner: "/docs/organization-admin-guide",
  manager: "/docs/manager-guide",
  agent: "/docs/agent-guide",
  owners: "/docs/seller-guide",
} as const;

export const SETUP_GUIDE = "/docs/organization-admin-guide#set-up-your-organization";
export const CLIENT_GUIDE = "/docs/whatsapp-client-guide";

export const LANDING_GUIDE_LINKS = [...Object.values(TOUR_GUIDES), ...Object.values(ROLE_GUIDES), SETUP_GUIDE, CLIENT_GUIDE, "/docs/faq"];
