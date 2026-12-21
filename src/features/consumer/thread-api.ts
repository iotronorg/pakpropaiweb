/**
 * FE-PUB-004 the consumer's side of an enquiry thread (SCR-PUB-015), against pakpropai@c045d69
 * `apps/enquiries/{views,services,safety}.py`. Every endpoint answers only a party to the thread;
 * `side` says which one (`user` = the person who asked, `responder` = the lister's team).
 *
 *   GET  threads/{id}/                      the thread; 404 when the caller isn't a party
 *   GET  threads/{id}/messages/?limit&offset   newest first (≤ 200); the other side's contact details are
 *                                           hidden and their photos left out until both sides share
 *   POST threads/{id}/messages/             {body} or multipart {body, files[] ≤ 3}; Idempotency-Key;
 *                                           409 enquiry.closed / enquiry.not_shared, 403 blocked, 429 limit,
 *                                           400 attachment (photo refused)
 *   POST threads/{id}/read/ · sharing/ {share} · close/ · report/ {category, text} (202) · block/ (DELETE lifts)
 *   GET  threads/{id}/attachments/{a}/      the photo (own always; the other side's while both share)
 *
 * A message-link session (`/l/{token}`, scope `thread`) covers every one of these paths.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { newIdempotencyKey } from "@/lib/api/request-context";
import {
  threadsAttachmentsRetrieve,
  threadsBlockCreate,
  threadsBlockDestroy,
  threadsCloseCreate,
  threadsList,
  threadsMessagesCreate,
  threadsMessagesList,
  threadsReadCreate,
  threadsReportCreate,
  threadsRetrieve,
  threadsSharingCreate,
} from "@/lib/api/generated/endpoints/threads/threads";
import type { ReportThreadRequest } from "@/lib/api/generated/model/reportThreadRequest";
import type { Thread } from "@/lib/api/generated/model/thread";
import type { ThreadMessage } from "@/lib/api/generated/model/threadMessage";

export type { Thread, ThreadMessage };

const enc = encodeURIComponent;

export const MAX_MESSAGE = 2000;
export const MAX_REPORT = 1000;
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PAGE = 50;
export type ThreadSide = "user" | "responder";
/** No socket for consumers (live updates are organization-scoped): look for replies now and then. */
export const POLL_MS = 30_000;
export const REPORT_CATEGORIES = ["fraud", "spam", "abuse", "discrimination", "other"] as const;
export const WARNINGS = ["external_link", "payment_request", "verification_code"] as const;
/** The body the backend stores for a photo-only message. */
export const PHOTO_ONLY = "[photo]";

export const threadKeys = {
  all: ["consumer", "thread"] as const,
  one: (id: string) => ["consumer", "thread", id] as const,
  messages: (id: string, count: number) => ["consumer", "thread", id, "messages", count] as const,
  list: (page: number, side: ThreadSide = "user") => ["consumer", "threads", side, page] as const,
};

/**
 * The thread is the caller's to read here: their own enquiry (`side: user`), or an enquiry on a private
 * owner's listing that they answer (`side: responder`, `kind: owner`; KI-FE-179: owners have no workspace
 * inbox). Anything else (agents, organizations, staff) goes to the professional link resolver.
 */
export type ThreadAnswer = { kind: "mine"; thread: Thread } | { kind: "not_mine" } | { kind: "link_scope" };

export function isWebThread(thread: Pick<Thread, "side" | "kind">): boolean {
  return thread.side === "user" || (thread.side === "responder" && thread.kind === "owner");
}

/** The private owner's side of a thread (KI-FE-179). */
export const isOwnerSide = (thread: Pick<Thread, "side">) => thread.side === "responder";

export async function fetchOwnThread(id: string, signal?: AbortSignal): Promise<ThreadAnswer> {
  try {
    const thread = await threadsRetrieve(enc(id), { signal });
    return isWebThread(thread) ? { kind: "mine", thread } : { kind: "not_mine" };
  } catch (e) {
    const err = toApiError(e);
    if (err.kind === "not_found") return { kind: "not_mine" };
    if (err.code === "link_scope") return { kind: "link_scope" };
    throw e;
  }
}

export function useOwnThread(id: string, enabled: boolean) {
  return useQuery({
    queryKey: threadKeys.one(id),
    queryFn: ({ signal }) => fetchOwnThread(id, signal),
    enabled,
    retry: false,
    refetchInterval: (q) => (q.state.data?.kind === "mine" ? POLL_MS : false),
  });
}

/** The newest `count` messages, oldest first for reading. "Show earlier" asks for more. */
export function useThreadMessages(id: string, count: number) {
  return useQuery({
    queryKey: threadKeys.messages(id, count),
    queryFn: async ({ signal }) => {
      const rows = await threadsMessagesList(enc(id), { limit: count, offset: 0 }, { signal });
      return { messages: [...rows].reverse(), more: rows.length === count };
    },
    placeholderData: keepPreviousData,
    refetchInterval: POLL_MS,
  });
}

function useThreadWrite<A>(id: string, write: (arg: A) => Promise<Thread>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (thread) => qc.setQueryData<ThreadAnswer>(threadKeys.one(id), { kind: "mine", thread }),
    onSettled: () => void qc.invalidateQueries({ queryKey: threadKeys.one(id) }),
  });
}

export const useMarkRead = (id: string) => useThreadWrite<void>(id, () => threadsReadCreate(enc(id)));
export const useSharing = (id: string) => useThreadWrite<boolean>(id, (share) => threadsSharingCreate(enc(id), { share }));
export const useCloseThread = (id: string) => useThreadWrite<void>(id, () => threadsCloseCreate(enc(id)));
// Both answer the thread (200; the DELETE is typed since backend s48, FBG-102).
export const useBlock = (id: string) => useThreadWrite<boolean>(id, (block) => (block ? threadsBlockCreate(enc(id)) : threadsBlockDestroy(enc(id))));

export function useReport(id: string) {
  return useMutation({ mutationFn: (body: ReportThreadRequest) => threadsReportCreate(enc(id), body) });
}

export type Outgoing = { body: string; files: File[]; key: string };

/**
 * Send a message. With photos through the generated multipart call (documented since backend s48, FBG-102);
 * text alone as JSON (the generated call is multipart only; the backend takes both). One Idempotency-Key
 * per message: a retry of the same send isn't posted twice. The headers are given whole because the options
 * replace the generated call's headers, and the shared client's default type is JSON.
 */
export async function postThreadMessage(id: string, { body, files, key }: Outgoing): Promise<ThreadMessage> {
  const headers = { "Idempotency-Key": key };
  if (files.length === 0) return (await api.post<ThreadMessage>(`/threads/${enc(id)}/messages/`, { body }, { headers })).data;
  return threadsMessagesCreate(enc(id), { ...(body ? { body } : {}), files }, { headers: { ...headers, "Content-Type": "multipart/form-data" } });
}

export function useSendMessage(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (message: Outgoing) => postThreadMessage(id, message),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: threadKeys.one(id) });
      void qc.invalidateQueries({ queryKey: [...threadKeys.one(id), "messages"] });
    },
  });
}

export { newIdempotencyKey };

/** Why a photo can't be added, before it is sent; null when it can. */
export function photoProblem(f: Pick<File, "type" | "size">): "type" | "size" | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(f.type)) return "type";
  if (f.size > MAX_PHOTO_BYTES) return "size";
  return null;
}

export function fetchAttachment(threadId: string, attachmentId: string, signal?: AbortSignal): Promise<Blob> {
  return threadsAttachmentsRetrieve(enc(threadId), enc(attachmentId), { signal });
}

/**
 * The caller's own enquiries (`user`), or enquiries on their own listings as a private owner (`responder`),
 * newest activity first (`/client`).
 */
export function useMyThreads(page: number, side: ThreadSide = "user") {
  return useQuery({
    queryKey: threadKeys.list(page, side),
    queryFn: ({ signal }) => threadsList({ side, page }, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** `requirement` is free JSON in the schema: `{intent, city, details}` for requirement threads. */
export type Requirement = { intent?: string; city?: string; details?: string };
export function readRequirement(value: unknown): Requirement | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === "string" && r[k] ? (r[k] as string) : undefined);
  const out = { intent: s("intent"), city: s("city"), details: s("details") };
  return out.intent || out.city || out.details ? out : null;
}
