"use client";

/**
 * FE-WA-002 replying (SCR-ORG-021/022), against pakpropai@0dc22d9:
 *
 * WhatsApp (per lead)
 *   POST leads/{id}/send-message/ {body}          201 ConversationMessage incl. `wa_message_id`. The backend sends
 *                                                 with the 24 h check skipped and records the message even when
 *                                                 WhatsApp refuses it: `wa_message_id: ""` = not delivered (FBG-060).
 *                                                 409 when the person stopped sharing contact details.
 *   POST leads/{id}/suggest-replies/              {suggestions: string[≤3]} — [] without an inbound message or on error
 *   POST whatsapp/sessions/{id}/take-control/     {conversation_mode, lock_ttl: 180}; 409 {held_by: user id}
 *   POST whatsapp/sessions/{id}/release-control/  {conversation_mode}; 403 for agents once the 180 s lock is gone
 * Who controls a chat and the 24 h window aren't readable (FBG-016): the control state is what this page did,
 * the window is estimated from the newest inbound WhatsApp message.
 *
 * Enquiry threads
 *   POST threads/{id}/messages/ {body}            Idempotency-Key; 409 enquiry.closed, 429 limit/throttle, 403 blocked
 *   POST threads/{id}/close/
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api, newIdempotencyKey } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { inboxKeys, type Message, type Thread, type ThreadMessage } from "./api";

export const MAX_THREAD_TEXT = 2000;
export const MAX_WHATSAPP_TEXT = 4096;
const WINDOW_MS = 24 * 3_600_000;

/* ── 24 h window ─────────────────────────────────────────────────────────── */

export type WindowState = { state: "open"; closesAt: string } | { state: "closed" } | { state: "unknown" };

/**
 * WhatsApp allows free text for 24 h after the person's last message. `messages` oldest first;
 * `hasOlder`: more pages exist. Unknown only when the loaded page is all recent outbound.
 */
export function whatsappWindow(messages: Message[], hasOlder: boolean, now = Date.now()): WindowState {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    if (m.channel === "whatsapp" && m.direction === "inbound") {
      const closes = Date.parse(m.created_at) + WINDOW_MS;
      return closes > now ? { state: "open", closesAt: new Date(closes).toISOString() } : { state: "closed" };
    }
  }
  if (!hasOlder) return { state: "closed" };
  const oldest = messages[0];
  return oldest && now - Date.parse(oldest.created_at) > WINDOW_MS ? { state: "closed" } : { state: "unknown" };
}

/* ── WhatsApp ───────────────────────────────────────────────────────────── */

type SentMessage = { id: string; direction: string; channel: string; body: string; sender_name: string | null; wa_message_id: string; created_at: string };

export function useSendWhatsApp(orgId: WorkspaceOrgId, leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => api.post<SentMessage>(`/leads/${encodeURIComponent(leadId)}/send-message/`, { body }).then((r) => r.data),
    // Every log that may hold this person's messages (the lead's and the contact's).
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
  });
}

export function useSuggestReplies(orgId: WorkspaceOrgId, leadId: string) {
  return useMutation({
    mutationKey: ["suggest-replies", orgId, leadId],
    mutationFn: () =>
      api.post<{ suggestions: unknown }>(`/leads/${encodeURIComponent(leadId)}/suggest-replies/`, {}).then((r) =>
        Array.isArray(r.data.suggestions) ? r.data.suggestions.map(String).filter(Boolean).slice(0, 3) : [],
      ),
  });
}

export type Control = "unknown" | "ai" | "mine" | "other";

const take = (sessionId: string) => api.post(`/whatsapp/sessions/${encodeURIComponent(sessionId)}/take-control/`, {});
const release = (sessionId: string) => api.post(`/whatsapp/sessions/${encodeURIComponent(sessionId)}/release-control/`, {});

/** null: not a "held by someone" conflict; "" when the holder isn't named. */
function heldBy(e: unknown): string | null {
  if (toApiError(e).status !== 409) return null;
  const data = isAxiosError(e) ? (e.response?.data as { held_by?: unknown } | undefined) : undefined;
  return data?.held_by != null ? String(data.held_by) : "";
}

/** Take over: `mine`, or `other` when someone else holds the chat. A lock we already hold (409 with our id) is ours. */
export function useTakeControl(sessionId: string | null, myUserId: string | undefined) {
  return useMutation({
    mutationFn: async (): Promise<Control> => {
      try {
        await take(sessionId!);
        return "mine";
      } catch (e) {
        const holder = heldBy(e);
        if (holder === null) throw e;
        return holder && holder === myUserId ? "mine" : "other";
      }
    },
  });
}

/**
 * Hand back to the assistant. For agents the backend refuses once its 180 s lock has expired
 * (FBG-060); then the chat is taken again (renewing our lock) and released.
 */
export function useReleaseControl(sessionId: string | null) {
  return useMutation({
    mutationFn: async (): Promise<Control> => {
      try {
        await release(sessionId!);
      } catch (e) {
        if (toApiError(e).status !== 403) throw e;
        try {
          await take(sessionId!);
        } catch (again) {
          if (heldBy(again) !== null) return "other";
          throw again;
        }
        await release(sessionId!);
      }
      return "ai";
    },
  });
}

/* ── Enquiry threads ─────────────────────────────────────────────────────── */

export function useSendThreadMessage(orgId: WorkspaceOrgId, threadId: string) {
  const qc = useQueryClient();
  return useMutation({
    // One key per message: a network retry of the same send isn't posted twice.
    mutationFn: ({ body, key }: { body: string; key: string }) =>
      api
        .post<ThreadMessage>(`/threads/${encodeURIComponent(threadId)}/messages/`, { body }, { headers: { "Idempotency-Key": key } })
        .then((r) => r.data),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: inboxKeys.threadMessages(orgId, threadId) });
      qc.invalidateQueries({ queryKey: inboxKeys.threads(orgId) });
    },
  });
}

export function useCloseThread(orgId: WorkspaceOrgId, threadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<Thread>(`/threads/${encodeURIComponent(threadId)}/close/`, {}).then((r) => r.data),
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.threads(orgId) }),
  });
}

export { newIdempotencyKey };
