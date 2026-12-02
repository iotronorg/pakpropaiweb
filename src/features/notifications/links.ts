/**
 * FE-CRM-007 part 2: where a notification opens (FBG-007, pakpropai@b25ddb2).
 *
 * The backend stores a workspace-relative `path` on each row (computed in `notify_user` callers)
 * plus `organization_id` when known. Paths emitted as of b25ddb2:
 *
 *   /leads/{id}                 lead.assigned                 → lead detail
 *   /leads/{id}/tasks           lead_task.due                 → lead detail, Tasks tab
 *   /viewings/{id}[/feedback]   viewing.changed / feedback    → calendar with the drawer open
 *   /appointments/{id}          viewing.booked / changed      → same
 *   /threads/{id}               enquiry events                → Inbox, that thread open
 *   /inbox/whatsapp/{session}   handoff.requested             → Inbox, that conversation open
 *   /listings/{id}              listing.moderated             → listing detail
 *   /saved-searches/{id}, /moderation                          → no /w screen: not a link
 *
 * Unknown or malformed paths are never followed (no open redirect): only these shapes map,
 * and every id segment is re-encoded.
 */

const SEG = "([A-Za-z0-9_-]{1,64})";
const RULES: Array<{ re: RegExp; to: (id: string) => string }> = [
  { re: new RegExp(`^/leads/${SEG}/tasks/?$`), to: (id) => `leads/${id}?tab=tasks` },
  { re: new RegExp(`^/leads/${SEG}/?$`), to: (id) => `leads/${id}` },
  { re: new RegExp(`^/(?:viewings|appointments)/${SEG}(?:/feedback)?/?$`), to: (id) => `calendar?open=${id}` },
  { re: new RegExp(`^/threads/${SEG}/?$`), to: (id) => `inbox?thread=${id}` },
  { re: new RegExp(`^/inbox/whatsapp/${SEG}/?$`), to: (id) => `inbox?wa=${id}` },
  { re: new RegExp(`^/listings/${SEG}/?$`), to: (id) => `listings/${id}` },
];

export type NotificationTarget = { path?: string | null; organization_id?: string | null };

/**
 * The `/w` URL a notification opens, or null when it has no screen here.
 * The workspace is the notification's organization when it is one of the person's
 * memberships; rows without an organization open in the current workspace; rows from an
 * organization the person no longer belongs to don't link.
 */
export function notificationHref(n: NotificationTarget, currentOrgId: string, memberOrgIds: readonly string[]): string | null {
  if (!n.path) return null;
  const org = n.organization_id ? (memberOrgIds.includes(n.organization_id) ? n.organization_id : null) : currentOrgId;
  if (!org) return null;
  for (const rule of RULES) {
    const m = rule.re.exec(n.path);
    if (m) return `/w/${encodeURIComponent(org)}/${rule.to(encodeURIComponent(m[1]!))}`;
  }
  return null;
}
