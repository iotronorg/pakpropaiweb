/**
 * UX-AUD-004: the legacy agent dashboard (`/agent/*`) is retired. An agent always works in an
 * organization (their own one-person organization when they have no agency, backend FBG-011), so every
 * old address maps to the same screen in the workspace. Old links in e-mails and bookmarks keep working.
 */
export function legacyAgentTarget(slug: readonly string[], orgId: string, search = ""): string {
  const w = `/w/${orgId}`;
  const [section, id, sub] = slug;
  const lead = (leadId: string) => `${w}/leads/${encodeURIComponent(leadId)}`;
  switch (section) {
    case undefined:
      return w;
    case "leads":
      if (!id) return `${w}/leads`;
      return sub === "copilot" || sub === "live-chat" ? `${lead(id)}?tab=conversation` : lead(id);
    case "appointments":
      return `${w}/calendar`;
    case "onboarding":
    case "profile":
      return `${w}/profile`;
    case "listings":
    case "notifications":
    case "analytics":
      return `${w}/${section}${search}`;
    default:
      // Frozen features (voice calls, syndication marketplace) and unknown pages: the workspace home.
      return w;
  }
}
