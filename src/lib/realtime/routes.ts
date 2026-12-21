/**
 * Which cached queries each realtime event makes stale (FRONTEND_ARCHITECTURE §7.4/§7.7, API map §15.6).
 * Invalidation refetches only queries on screen; the rest refetch when next shown. Polling stays as the
 * fallback: events are best effort and the socket may be unavailable (FBG-028, or refused with 4003).
 */
import { orgKey } from "@/lib/api/query-keys";
import type { RealtimeEvent } from "./manager";

type Key = readonly unknown[];

const NOTIFICATIONS: Key = ["me", "notifications"];
/** `features/pending-actions` (FBG-152): the person's own, of every organization. */
const PENDING_ACTIONS: Key = ["me", "pending-actions"];

/** Domains whose screens show live state; all refetched after a reconnect. */
export function liveKeys(orgId: string): Key[] {
  return [
    orgKey(orgId, "inbox"),
    orgKey(orgId, "leads"),
    orgKey(orgId, "pipeline"),
    orgKey(orgId, "appointments"),
    orgKey(orgId, "tasks"),
    NOTIFICATIONS,
  ];
}

function leadDetail(orgId: string, data: Record<string, unknown> | undefined): Key {
  const id = typeof data?.lead_id === "string" ? data.lead_id : null;
  // No lead id (a conversation without a lead, control.changed): every open lead page may show it.
  return id ? orgKey(orgId, "leads", "detail", id) : orgKey(orgId, "leads", "detail");
}

export function keysForEvent(orgId: string, event: RealtimeEvent): Key[] {
  // An event for another organization (personal notifications carry their own org) touches only personal data.
  const sameOrg = event.org_id == null || event.org_id === orgId;
  switch (event.type) {
    case "message.inbound":
    case "message.outbound":
    case "message.status":
    case "handoff.requested":
    case "control.changed":
      return sameOrg ? [orgKey(orgId, "inbox"), leadDetail(orgId, event.data)] : [];
    case "lead.created":
      return sameOrg ? [orgKey(orgId, "leads"), orgKey(orgId, "pipeline")] : [];
    case "lead.assigned":
      return sameOrg ? [orgKey(orgId, "leads"), orgKey(orgId, "pipeline"), orgKey(orgId, "inbox")] : [];
    case "viewing.changed":
      return sameOrg ? [orgKey(orgId, "appointments"), orgKey(orgId, "leads", "detail")] : [];
    case "notification.created":
      return [NOTIFICATIONS];
    case "pending_action.created":
      // Personal: whatever organization it is about.
      return [PENDING_ACTIONS];
    default:
      // presence.changed and the legacy agent-room messages are for screens that subscribe themselves.
      return [];
  }
}
