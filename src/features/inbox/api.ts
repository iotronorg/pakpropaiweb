"use client";

/**
 * FE-WA-001 Inbox on the unified list (FE-CRM-010; backend pakpropai@b25ddb2, FBG-005/016).
 *
 *   GET  inbox/?filter=needs_reply|ai|mine|unassigned|threads|whatsapp&q&cursor&limit
 *        {results: [row], next_cursor}; WhatsApp conversations + enquiry threads the caller may see,
 *        newest activity first. Row: kind, id (session or thread id), lead_id, contact {name, phone,
 *        contact_withheld}, assigned_agent, controller (ai|agent|blocked), controlled_by, needs_reply,
 *        handoff_requested_at, last_message {direction in|out, preview, at}, unread_count (per member),
 *        window_expires_at, window_open, opted_out; threads add subject, status.
 *   POST inbox/whatsapp/{id}/read/                 204; marks a WhatsApp conversation read for me
 * A WhatsApp row opens as its lead's conversation:
 *   GET leads/{id}/messages/?before&limit          CRM log + WhatsApp chat, newest first, cursor `next`
 * Enquiry threads
 *   GET  threads/{id}/ · threads/{id}/messages/?limit&offset · POST threads/{id}/read/
 * Scope is the membership (staff: the organization; agents: their leads). People with only CRM
 * messages (no WhatsApp chat) are not inbox rows: their log is on the lead page.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { inboxRetrieve, inboxWhatsappRetrieve } from "@/lib/api/generated/endpoints/inbox/inbox";
import type { InboxRow } from "@/lib/api/generated/model/inboxRow";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

/** List filters (SCR-ORG-020); "all" sends none. `unassigned` is for staff. */
export const INBOX_FILTERS = ["all", "needs_reply", "mine", "unassigned", "ai", "threads"] as const;
export type InboxFilter = (typeof INBOX_FILTERS)[number];
const INBOX_PAGE = 30;
const POLL_LIST = 30_000;
const POLL_OPEN = 10_000;

/** One inbox row (typed since backend s48, FBG-094). `kind` whatsapp: `id` is the session id; thread: the thread id. */
export type { InboxRow };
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
  /** Outbound WhatsApp rows only (FBG-063); null = unknown. */
  delivery_status?: "queued" | "sent" | "delivered" | "read" | "failed" | null;
  status_at?: string | null;
  error_code?: string | null;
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
  /** Our side shares its contact details; `contacts_shared`: both sides do; `blocked`: our side blocked theirs. */
  sharing: boolean;
  contacts_shared: boolean;
  blocked: boolean;
  created_at: string;
  last_message_at: string | null;
};
export type ThreadMessage = { id: string; side: "user" | "responder"; body: string; attachments: readonly { id: string }[]; warnings: string[]; created_at: string };

export const inboxKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "inbox"),
  list: (orgId: WorkspaceOrgId, filter: InboxFilter, q: string) => orgKey(orgId, "inbox", "list", filter, q),
  leadMessages: (orgId: WorkspaceOrgId, leadId: string) => orgKey(orgId, "inbox", "lead", leadId),
  threads: (orgId: WorkspaceOrgId) => orgKey(orgId, "inbox", "threads"),
  threadMessages: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "inbox", "thread", id),
};

/** At least 2 characters (a name); the backend matches phones from 3 digits. */
export const searchTerm = (q: string) => (q.trim().length >= 2 ? q.trim() : "");

export function useInbox(orgId: WorkspaceOrgId, filter: InboxFilter, q: string) {
  return useInfiniteQuery({
    queryKey: inboxKeys.list(orgId, filter, q),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      inboxRetrieve({ limit: INBOX_PAGE, ...(filter !== "all" ? { filter } : {}), ...(q ? { q } : {}), ...(pageParam ? { cursor: pageParam } : {}) }, { signal }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    refetchInterval: POLL_LIST,
  });
}

/** One WhatsApp conversation, for a link to one that isn't on the loaded list (FBG-064). 404 when not yours. */
export function useConversation(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<InboxRow>({
    // Under "list" so that marking it read refreshes it too.
    queryKey: [...inboxKeys.all(orgId), "list", "one", id],
    queryFn: ({ signal }) => inboxWhatsappRetrieve(encodeURIComponent(id), { signal }),
    enabled,
    retry: false,
    refetchInterval: POLL_LIST,
  });
}

/** Opening a WhatsApp conversation marks it read for me; the list's unread counts refresh. */
export function useMarkConversationRead(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => api.post(`/inbox/whatsapp/${encodeURIComponent(sessionId)}/read/`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: [...inboxKeys.all(orgId), "list"] }),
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

export function useLeadMessages(orgId: WorkspaceOrgId, leadId: string, enabled: boolean) {
  return useMessageLog(inboxKeys.leadMessages(orgId, leadId), enabled ? `/leads/${encodeURIComponent(leadId)}/messages/` : null);
}

/** Everything said with one person, over all their leads the caller sees (FE-CRM-016). Under "leads": see contacts/api. */
export function useContactMessages(orgId: WorkspaceOrgId, userId: string, enabled: boolean) {
  return useMessageLog(orgKey(orgId, "leads", "contacts", "messages", userId), enabled ? `/leads/contacts/${encodeURIComponent(userId)}/messages/` : null);
}

/** Oldest first, for display. */
export const oldestFirst = (pages: MessagePage[] | undefined): Message[] => [...(pages?.flatMap((p) => p.results) ?? [])].reverse();

/** A thread not on the loaded list page (deep link). */
export function useThread(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<Thread>({
    queryKey: [...inboxKeys.threads(orgId), "one", id],
    queryFn: ({ signal }) => api.get<Thread>(`/threads/${encodeURIComponent(id)}/`, { signal }).then((r) => r.data),
    enabled,
    retry: false,
    refetchInterval: POLL_LIST, // the other side can share, stop sharing or close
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
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.all(orgId) }),
  });
}
