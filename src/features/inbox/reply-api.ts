"use client";

/**
 * FE-WA-002 replying (SCR-ORG-021/022), against pakpropai@b25ddb2 (FBG-016/060, FE-CRM-010):
 *
 * WhatsApp (per lead)
 *   GET  leads/{id}/  → `conversation` {session_id, controller ai|agent|blocked, controlled_by {id, name},
 *                       window_expires_at, window_open, opted_out, handoff_requested_at, handoff_reason}
 *                       or null when the person has no WhatsApp chat with the organization
 *   POST leads/{id}/send-message/ {body}          Idempotency-Key (a repeat returns the first message, 200).
 *                                                 201 = WhatsApp accepted it. 409 whatsapp.window_closed (also
 *                                                 with no chat) · whatsapp.opted_out · lead.contact_withheld;
 *                                                 502 whatsapp.send_failed — nothing sent, nothing recorded
 *   POST leads/{id}/suggest-replies/              {suggestions: string[≤3]} — [] without an inbound message or on error
 *   POST whatsapp/sessions/{id}/take-control/     {force?} → {conversation_mode, lock_ttl: 180}; 409 {held_by: user id};
 *                                                 managers may force it from a teammate (UX-AUD-017)
 *   POST whatsapp/sessions/{id}/release-control/  {conversation_mode}; 403 for agents once the 180 s lock is gone
 *   socket {type: "ping", session_id}             renews the holder's 180 s lock (the backend's beat task hands
 *                                                 a chat whose lock lapsed back to the assistant every minute)
 *
 * Enquiry threads
 *   POST threads/{id}/messages/ {body} or multipart {body, files[] ≤ 3}   Idempotency-Key; 409 enquiry.closed /
 *                                                 enquiry.not_shared (photos), 429 limit/throttle, 400 attachment
 *   POST threads/{id}/sharing/ {share} · report/ · block/ (DELETE lifts)   FE-WA-005
 *   POST threads/{id}/close/
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { isAxiosError } from "axios";
import { api, newIdempotencyKey } from "@/lib/api";
import { postThreadMessage } from "@/features/consumer/thread-api";
import { toApiError } from "@/lib/api/errors";
import { threadsBlockCreate, threadsBlockDestroy, threadsSharingCreate } from "@/lib/api/generated/endpoints/threads/threads";
import { orgKey } from "@/lib/api/query-keys";
import { useRealtimeSend } from "@/lib/realtime/react";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { inboxKeys, type Message, type Thread } from "./api";

export const MAX_THREAD_TEXT = 2000;
export const MAX_WHATSAPP_TEXT = 4096;
const WINDOW_MS = 24 * 3_600_000;

/* ── 24 h window ─────────────────────────────────────────────────────────── */

export type WindowState = { state: "open"; closesAt: string } | { state: "closed" } | { state: "unknown" };

/** The lead's WhatsApp conversation state (FBG-016); null = no chat with this organization's number. */
export type ConversationState = {
  session_id: string;
  controller: "ai" | "agent" | "blocked" | string;
  controlled_by: { id: string; name: string | null } | null;
  window_expires_at: string | null;
  window_open: boolean;
  opted_out: boolean;
  handoff_requested_at?: string | null;
  handoff_reason?: string | null;
};

/** The window from the shipped state, re-evaluated against `now` so it closes while the page is open. */
export function stateWindow(c: ConversationState | null, now = Date.now()): WindowState {
  if (!c?.window_expires_at) return { state: "closed" };
  return Date.parse(c.window_expires_at) > now ? { state: "open", closesAt: c.window_expires_at } : { state: "closed" };
}

/** Who controls the chat, from the shipped state. */
export function stateControl(c: ConversationState | null, myUserId: string | undefined): Control {
  if (!c || c.controller === "ai") return "ai";
  if (c.controller !== "agent") return "other";
  return c.controlled_by && myUserId && c.controlled_by.id === myUserId ? "mine" : "other";
}

/**
 * Fallback for a backend without `conversation`: WhatsApp allows free text for 24 h after the
 * person's last message. `messages` oldest first; `hasOlder`: more pages exist.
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

/** Refresh what a send or a control change affects: the logs, the inbox list, the lead's state. */
export function useRefreshConversation(orgId: WorkspaceOrgId, leadId: string) {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
      qc.invalidateQueries({ queryKey: orgKey(orgId, "leads", "detail", leadId) }),
    ]);
}

/** `key`: one Idempotency-Key per message, reused when the same text is retried. */
export function useSendWhatsApp(orgId: WorkspaceOrgId, leadId: string) {
  const refresh = useRefreshConversation(orgId, leadId);
  return useMutation({
    mutationFn: ({ body, key }: { body: string; key: string }) =>
      api.post<SentMessage>(`/leads/${encodeURIComponent(leadId)}/send-message/`, { body }, { headers: { "Idempotency-Key": key } }).then((r) => r.data),
    onSettled: refresh,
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

/** `force`: a manager takes the chat from a teammate who holds it (UX-AUD-017; backend `is_manager`). */
const take = (sessionId: string, force = false) =>
  api.post(`/whatsapp/sessions/${encodeURIComponent(sessionId)}/take-control/`, force ? { force: true } : {});
const release = (sessionId: string) => api.post(`/whatsapp/sessions/${encodeURIComponent(sessionId)}/release-control/`, {});

/** null: not a "held by someone" conflict; "" when the holder isn't named. */
function heldBy(e: unknown): string | null {
  if (toApiError(e).status !== 409) return null;
  const data = isAxiosError(e) ? (e.response?.data as { held_by?: unknown } | undefined) : undefined;
  return data?.held_by != null ? String(data.held_by) : "";
}

/**
 * Take over: `mine`, or `other` when someone else holds the chat. A lock we already hold (409 with our id) is
 * ours. `force` (managers, after confirming): from the teammate who holds it.
 */
export function useTakeControl(sessionId: string | null, myUserId: string | undefined) {
  return useMutation({
    mutationFn: async (force: boolean | void): Promise<Control> => {
      try {
        await take(sessionId!, force === true);
        return "mine";
      } catch (e) {
        const holder = heldBy(e);
        if (holder === null) throw e;
        return holder && holder === myUserId ? "mine" : "other";
      }
    },
  });
}

/** How often a held chat's lock is renewed while the person works in it. */
export const RENEW_MS = 30_000;
/** Typing, clicking or scrolling within this long counts as working in the chat. */
export const ACTIVE_MS = 60_000;
const ACTIVITY = ["keydown", "pointerdown", "wheel", "touchstart"] as const;

/**
 * UX-J7: keeps the lock on a chat this person holds while they work in it. The lock lasts 180 s and only a
 * ping naming the chat, or a send, renews it, so an agent reading the history or writing a long reply lost
 * the chat to the assistant after 3 minutes. While the tab is visible and they were active in the last
 * minute, it is renewed every 30 s: on the socket, or (realtime off or down) by taking the chat again. An
 * agent who walks away still loses it a few minutes later, so the person isn't left waiting.
 */
export function useKeepControl(sessionId: string | null, held: boolean) {
  const send = useRealtimeSend();
  useEffect(() => {
    if (!held || !sessionId) return;
    let last = Date.now();
    const seen = () => {
      last = Date.now();
    };
    for (const e of ACTIVITY) window.addEventListener(e, seen, { capture: true, passive: true });
    const id = setInterval(() => {
      if (document.visibilityState !== "visible" || Date.now() - last > ACTIVE_MS) return;
      if (!send({ type: "ping", session_id: sessionId })) void take(sessionId).catch(() => undefined);
    }, RENEW_MS);
    return () => {
      clearInterval(id);
      for (const e of ACTIVITY) window.removeEventListener(e, seen, { capture: true });
    };
  }, [held, sessionId, send]);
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
    mutationFn: (message: { body: string; files: File[]; key: string }) => postThreadMessage(threadId, message),
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
  });
}

/** Share or stop sharing our contact details. While both share, names, numbers and photos show. */
export function useThreadSharing(orgId: WorkspaceOrgId, threadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (share: boolean) => threadsSharingCreate(encodeURIComponent(threadId), { share }),
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
  });
}

/** Blocking closes every thread with the person and stops new ones; lifting it leaves them closed. */
export function useBlockPerson(orgId: WorkspaceOrgId, threadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (block: boolean) => (block ? threadsBlockCreate(encodeURIComponent(threadId)) : threadsBlockDestroy(encodeURIComponent(threadId))),
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
  });
}

export function useCloseThread(orgId: WorkspaceOrgId, threadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<Thread>(`/threads/${encodeURIComponent(threadId)}/close/`, {}).then((r) => r.data),
    onSettled: () => qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
  });
}

export { newIdempotencyKey };
