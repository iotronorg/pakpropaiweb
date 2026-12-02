"use client";

/**
 * FE-WA-001 Inbox, two-tab fallback until the unified inbox exists (FBG-005).
 *
 * Conversations tab (people among the caller's leads; their CRM + WhatsApp messages)
 *   GET leads/contacts/?search&limit&offset       name, or phone (≥ 4 digits); ordered by newest lead,
 *                                                 no last message / unread (FBG-005)
 *   GET leads/contacts/{user_id}/                 the person's leads here
 *   GET leads/contacts/{user_id}/messages/?before&limit   CRM + WhatsApp, newest first, cursor `next`
 *   (`whatsapp/history/` would list sessions by last message, but returns nothing to agents and
 *   organization accounts: it compares "92…" session phones with "+92…" lead phones — FBG-059.)
 * Lead detail Conversation tab
 *   GET leads/{id}/messages/?before&limit          the same message shape for one lead
 * Enquiries tab (listing enquiries the caller may answer)
 *   GET  threads/?side=responder&page             newest first, `unread`
 *   GET  threads/{id}/messages/?limit&offset      newest first
 *   GET  threads/{id}/                            when the opened thread isn't on the loaded page
 *   POST threads/{id}/read/
 * Scope today follows the legacy account type (FBG-002): agents see their leads' sessions,
 * developer accounts their administered organization's.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { adaptLimitOffset, adaptPageNumber } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const INBOX_TABS = ["conversations", "enquiries"] as const;
export type InboxTab = (typeof INBOX_TABS)[number];
const CONTACTS_PAGE = 30;
const POLL_LIST = 30_000;
const POLL_OPEN = 10_000;

export type ContactRow = { id: string; name: string | null; phone: string | null; contact_withheld: boolean; tags: string[]; leads: number; open_leads: number; last_lead_at: string | null; last_contacted_at: string | null };
export type ContactLead = { id: string; status: string; stage: { name: string } | null; score: number | null; assigned_agent_name: string | null; intent: string | null };
export type ContactDetail = { id: string; name: string | null; phone: string | null; contact_withheld: boolean; whatsapp: boolean; leads: ContactLead[] };
export type Author = "person" | "team" | "automated";
export type Message = {
  id: string | number;
  channel: string;
  direction: "inbound" | "outbound";
  author: Author;
  sender_name: string | null;
  msg_type: string | null;
  body: string;
  has_media: boolean;
  lead_id: string | null;
  created_at: string;
};
export type Thread = {
  id: string;
  side: "user" | "responder";
  kind: string;
  status: string;
  listing: string | null;
  subject: string;
  counterpart: { name: string | null; phone: string | null };
  unread: boolean;
  contacts_shared: boolean;
  blocked: boolean;
  created_at: string;
  last_message_at: string | null;
};
export type ThreadMessage = { id: string; side: "user" | "responder"; body: string; attachments: unknown[]; warnings: string[]; created_at: string };

export const inboxKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "inbox"),
  contacts: (orgId: WorkspaceOrgId, search: string) => orgKey(orgId, "inbox", "contacts", search),
  contact: (orgId: WorkspaceOrgId, userId: string) => orgKey(orgId, "inbox", "contact", userId),
  messages: (orgId: WorkspaceOrgId, userId: string) => orgKey(orgId, "inbox", "messages", userId),
  leadMessages: (orgId: WorkspaceOrgId, leadId: string) => orgKey(orgId, "inbox", "lead", leadId),
  threads: (orgId: WorkspaceOrgId) => orgKey(orgId, "inbox", "threads"),
  threadMessages: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "inbox", "thread", id),
};

/** At least 2 characters (a name) — the backend matches phones from 4 digits. */
export const searchTerm = (q: string) => (q.trim().length >= 2 ? q.trim() : "");

export function useContacts(orgId: WorkspaceOrgId, search: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: inboxKeys.contacts(orgId, search),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api
        .get("/leads/contacts/", { params: { limit: CONTACTS_PAGE, offset: pageParam, ...(search ? { search } : {}) }, signal })
        .then((r) => adaptLimitOffset<ContactRow>(r.data, CONTACTS_PAGE, pageParam)),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    enabled,
    refetchInterval: POLL_LIST,
  });
}

export function useContact(orgId: WorkspaceOrgId, userId: string | null) {
  return useQuery<ContactDetail>({
    queryKey: inboxKeys.contact(orgId, userId ?? ""),
    queryFn: ({ signal }) => api.get<ContactDetail>(`/leads/contacts/${encodeURIComponent(userId!)}/`, { signal }).then((r) => r.data),
    enabled: Boolean(userId),
    staleTime: 60_000,
    retry: false,
  });
}

type MessagePage = { results: Message[]; next: string | null };

/** Newest first, 50 at a time; `next` is the cursor for older ones. Polled while open. */
function useMessageLog(key: readonly unknown[], path: string | null) {
  return useInfiniteQuery({
    queryKey: key,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      api
        .get<MessagePage>(path!, { params: { limit: 50, ...(pageParam ? { before: pageParam } : {}) }, signal })
        .then((r) => r.data),
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: Boolean(path),
    refetchInterval: POLL_OPEN,
    retry: false,
  });
}

export function useContactMessages(orgId: WorkspaceOrgId, userId: string | null) {
  return useMessageLog(inboxKeys.messages(orgId, userId ?? ""), userId ? `/leads/contacts/${encodeURIComponent(userId)}/messages/` : null);
}

export function useLeadMessages(orgId: WorkspaceOrgId, leadId: string, enabled: boolean) {
  return useMessageLog(inboxKeys.leadMessages(orgId, leadId), enabled ? `/leads/${encodeURIComponent(leadId)}/messages/` : null);
}

/** Oldest first, for display. */
export const oldestFirst = (pages: MessagePage[] | undefined): Message[] => [...(pages?.flatMap((p) => p.results) ?? [])].reverse();

export function useThreads(orgId: WorkspaceOrgId, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: inboxKeys.threads(orgId),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api.get("/threads/", { params: { side: "responder", page: pageParam }, signal }).then((r) => adaptPageNumber<Thread>(r.data)),
    getNextPageParam: (last) => last.nextPage ?? undefined,
    enabled,
    refetchInterval: POLL_LIST,
  });
}

/** A thread not on the loaded list page (deep link). */
export function useThread(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<Thread>({
    queryKey: [...inboxKeys.threads(orgId), "one", id],
    queryFn: ({ signal }) => api.get<Thread>(`/threads/${encodeURIComponent(id)}/`, { signal }).then((r) => r.data),
    enabled,
    retry: false,
  });
}

export function useThreadMessages(orgId: WorkspaceOrgId, id: string | null) {
  return useInfiniteQuery({
    queryKey: inboxKeys.threadMessages(orgId, id ?? ""),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api
        .get<ThreadMessage[]>(`/threads/${encodeURIComponent(id!)}/messages/`, { params: { limit: 50, offset: pageParam }, signal })
        .then((r) => ({ items: r.data, nextOffset: r.data.length === 50 ? pageParam + 50 : null })),
    getNextPageParam: (last) => last.nextOffset ?? undefined,
    enabled: Boolean(id),
    refetchInterval: POLL_OPEN,
  });
}

export function useMarkThreadRead(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<Thread>(`/threads/${encodeURIComponent(id)}/read/`, {}).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.threads(orgId) }),
  });
}
