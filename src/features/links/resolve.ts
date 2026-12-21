/**
 * FE-PUB-001 link resolver (FRONTEND_ARCHITECTURE §4.4, SCR-PUB-010).
 *
 * A backend link names an object but not the workspace. Detail endpoints answer within the
 * active membership (`X-Organization-ID`; another organization's id → 403, an object outside it
 * → 404), so the resolver asks once per membership, primary first, and stops at the first
 * answer. The object's `organization_id` (FBG-041) picks the workspace when it is one of the
 * person's memberships. 403 and 404 look the same to the person: "not available".
 *
 *   lead, leadTasks   GET leads/{id}/
 *   appointment       GET leads/appointments/{id}/
 *   thread            GET threads/{id}/          (responder side only; `side: "user"` is the consumer's
 *                                                 own enquiry → the consumer page, FE-PUB-004)
 *   conversation      GET inbox/whatsapp/{id}/   (FBG-064)
 */
import type { AxiosRequestConfig } from "axios";
import { toApiError } from "@/lib/api/errors";
import { inboxWhatsappRetrieve } from "@/lib/api/generated/endpoints/inbox/inbox";
import { leadsAppointmentsRetrieve, leadsRetrieve } from "@/lib/api/generated/endpoints/leads/leads";
import { threadsRetrieve } from "@/lib/api/generated/endpoints/threads/threads";
import { isLinkId, workspaceHref, type LinkKind, type LinkTarget } from "@/lib/links";
import type { Session } from "@/lib/session/types";

export type ResolvableKind = Exclude<LinkKind, "listing">; // listings: the public page (FE-PUB-002)

/** What the resolver reads from any detail answer (FBG-041 `organization_id`; threads' `side`). */
type Found = { organization_id?: string | null; side?: string } | void;

type Rule = {
  /** Generated client call (FE-FOUND-012); the id arrives already encoded. */
  fetch: (id: string, options: AxiosRequestConfig) => Promise<Found>;
  /** False when the object was found but is not a professional's to open (e.g. the consumer side). */
  accept?: (data: Exclude<Found, void>) => boolean;
};

const RULES: Record<ResolvableKind, Rule> = {
  lead: { fetch: leadsRetrieve },
  leadTasks: { fetch: leadsRetrieve },
  appointment: { fetch: leadsAppointmentsRetrieve },
  thread: { fetch: threadsRetrieve, accept: (d) => d.side !== "user" },
  // An `InboxRow` (FBG-094, s48); it names no organization, so only success matters here.
  conversation: { fetch: (id, options) => inboxWhatsappRetrieve(id, options).then(() => undefined) },
};

/** At most this many memberships are tried (one request each). */
export const MAX_PROBES = 10;

export type Resolution = { status: "found"; href: string } | { status: "unavailable" };

/** Membership organization ids, primary first. */
export function probeOrder(session: Session): string[] {
  const sorted = [...session.memberships].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  return sorted.map((m) => m.organization.id).slice(0, MAX_PROBES);
}

/**
 * Find the workspace that can open `target`. Throws on network/server errors (the page offers a
 * retry); 403/404 from one membership moves on to the next.
 */
export async function resolveLink(target: LinkTarget & { kind: ResolvableKind }, session: Session, signal?: AbortSignal): Promise<Resolution> {
  if (!isLinkId(target.id)) return { status: "unavailable" };
  const rule = RULES[target.kind];
  const orgs = probeOrder(session);
  for (const org of orgs) {
    let data: Exclude<Found, void>;
    try {
      data = (await rule.fetch(encodeURIComponent(target.id), { headers: { "X-Organization-ID": org }, signal })) ?? {};
    } catch (e) {
      const kind = toApiError(e).kind;
      if (kind === "not_found" || kind === "forbidden" || kind === "feature_disabled") continue;
      throw e;
    }
    if (rule.accept && !rule.accept(data)) return { status: "unavailable" };
    const owner = typeof data.organization_id === "string" && orgs.includes(data.organization_id) ? data.organization_id : org;
    return { status: "found", href: workspaceHref(owner, target) };
  }
  return { status: "unavailable" };
}
