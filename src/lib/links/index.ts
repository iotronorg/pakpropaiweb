/**
 * Backend-emitted paths (FRONTEND_ARCHITECTURE §4.4). The backend writes a workspace-relative
 * path on notifications and appends it to `FRONTEND_URL` in emails and WhatsApp messages, so the
 * same path arrives either inside the app (FE-CRM-007) or as a top-level URL (FE-PUB-001).
 *
 * Paths emitted as of pakpropai@c045d69 that open a professional screen:
 *
 *   /leads/{id}                 lead.assigned                 → lead detail
 *   /leads/{id}/tasks           lead_task.due (email)         → lead detail, Tasks tab
 *   /viewings/{id}[/feedback]   viewing reminders (email)     → calendar with the drawer open
 *   /appointments/{id}          viewing.booked / changed      → same
 *   /threads/{id}               enquiry events                → Inbox, that thread open
 *   /inbox/whatsapp/{session}   handoff.requested             → Inbox, that conversation open
 *   /listings/{id}              listing.moderated             → listing detail
 *   /leads?agent=none, /calendar   team.member_left           → that list (`matchListPath`, QA-BE-061)
 *
 * `/saved-searches/{id}` and `/moderation` have no professional screen here. Unknown or malformed
 * paths never match (no open redirect): only these shapes map, and every id is re-encoded.
 */

export type LinkKind = "lead" | "leadTasks" | "appointment" | "thread" | "conversation" | "listing";

const SEG = "([A-Za-z0-9_-]{1,64})";
const ID = new RegExp(`^${SEG}$`);

const RULES: ReadonlyArray<{ kind: LinkKind; re: RegExp }> = [
  { kind: "leadTasks", re: new RegExp(`^/leads/${SEG}/tasks/?$`) },
  { kind: "lead", re: new RegExp(`^/leads/${SEG}/?$`) },
  { kind: "appointment", re: new RegExp(`^/(?:viewings|appointments)/${SEG}(?:/feedback)?/?$`) },
  { kind: "thread", re: new RegExp(`^/threads/${SEG}/?$`) },
  { kind: "conversation", re: new RegExp(`^/inbox/whatsapp/${SEG}/?$`) },
  { kind: "listing", re: new RegExp(`^/listings/${SEG}/?$`) },
];

/** The screen inside `/w/{org}/` for each kind (id already encoded). */
const SCREEN: Record<LinkKind, (id: string) => string> = {
  lead: (id) => `leads/${id}`,
  leadTasks: (id) => `leads/${id}?tab=tasks`,
  appointment: (id) => `calendar?open=${id}`,
  thread: (id) => `inbox?thread=${id}`,
  conversation: (id) => `inbox?wa=${id}`,
  listing: (id) => `listings/${id}`,
};

export type LinkTarget = { kind: LinkKind; id: string };

/** Which object a backend path points at, or null for anything else. */
export function matchBackendPath(path: string): LinkTarget | null {
  for (const rule of RULES) {
    const m = rule.re.exec(path);
    if (m) return { kind: rule.kind, id: m[1]! };
  }
  return null;
}

/** Lists a backend path may open, exactly as written: the leads nobody works, and the calendar. */
const LISTS: Readonly<Record<string, string>> = { "/leads?agent=none": "leads?agent=none", "/calendar": "calendar" };

/** `/w/{org}/…` for a path that names a list, or null. */
export function matchListPath(orgId: string, path: string): string | null {
  return Object.hasOwn(LISTS, path) ? `/w/${encodeURIComponent(orgId)}/${LISTS[path]}` : null;
}

/** Ids in links are short tokens (UUIDs, numbers); anything else is refused before any request. */
export function isLinkId(id: string): boolean {
  return ID.test(id);
}

/** `/w/{org}/…` for a target. */
export function workspaceHref(orgId: string, target: LinkTarget): string {
  return `/w/${encodeURIComponent(orgId)}/${SCREEN[target.kind](encodeURIComponent(target.id))}`;
}
