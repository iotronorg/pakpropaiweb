"use client";

/**
 * SCR-ORG-020/021/022 Inbox (FE-WA-001, unified list since FE-CRM-010).
 *
 * One list from `GET inbox/` — WhatsApp conversations and listing enquiries, newest activity
 * first — with the spec's filters (All · Needs reply · Mine · Unassigned (staff) · AI handling ·
 * Enquiries) and a name/phone search. `?filter=&wa=<session id>|thread=<thread id>`; the
 * old `?tab=enquiries&open=<thread id>` links still open the thread. A WhatsApp conversation
 * opens as its lead's message log with the reply area; opening it marks it read for me.
 * Desktop: list and conversation side by side; phones: the list, then the conversation with Back.
 * Lists poll every 30 s, an open conversation every 10 s (no realtime yet, FBG-006).
 */
import { ArrowLeft, Bot, CalendarPlus, Inbox, Lock, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import { useLead } from "@/features/leads/api";
import { PHOTO_ONLY } from "@/features/consumer/thread-api";
import { toApiError } from "@/lib/api/errors";
import { formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { cn } from "@/lib/utils";
import {
  INBOX_FILTERS,
  oldestFirst,
  searchTerm,
  useInbox,
  useConversation,
  useLeadMessages,
  useMarkConversationRead,
  useMarkThreadRead,
  useThread,
  useThreadMessages,
  type InboxFilter,
  type InboxRow,
} from "./api";
import { Bubble, MessageLog, ThreadBubble } from "./MessageLog";
import { ThreadReply, WhatsAppReply } from "./Reply";
import { SharingBar, ThreadMenu } from "./ThreadTools";
import { useCloseThread } from "./reply-api";

export function InboxPage({ orgId }: { orgId: string }) {
  const t = useTranslations("inbox");
  const caps = useCapabilities();
  if (!caps.has("inbox.view_all") && !caps.has("inbox.view_assigned")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <InboxScreen orgId={orgId} />;
}

type Open = { kind: "whatsapp" | "thread"; id: string } | null;

function useInboxParams(staff: boolean) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const raw = search.get("filter") ?? "";
  const filter: InboxFilter =
    (INBOX_FILTERS as readonly string[]).includes(raw) && (raw !== "unassigned" || staff) ? (raw as InboxFilter) : "all";
  const wa = search.get("wa");
  const thread = search.get("thread") ?? (search.get("tab") === "enquiries" ? search.get("open") : null);
  const open: Open = wa ? { kind: "whatsapp", id: wa } : thread ? { kind: "thread", id: thread } : null;
  const set = (next: { filter?: InboxFilter; open?: Open }) => {
    const p = new URLSearchParams(search.toString());
    p.delete("tab");
    if (next.filter) {
      if (next.filter === "all") p.delete("filter");
      else p.set("filter", next.filter);
    }
    if (next.open !== undefined) {
      p.delete("open");
      p.delete("wa");
      p.delete("thread");
      if (next.open) p.set(next.open.kind === "whatsapp" ? "wa" : "thread", next.open.id);
    }
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { filter, open, set };
}

function InboxScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("inbox");
  const caps = useCapabilities();
  const staff = caps.has("inbox.view_all");
  const { filter, open, set } = useInboxParams(staff);
  const [query, setQuery] = useState("");
  const q = searchTerm(useDeferredValue(query));
  const list = useInbox(orgId, filter, q);
  const rows = useMemo(() => list.data?.pages.flatMap((p) => p.results) ?? [], [list.data]);
  const openRow = open ? rows.find((r) => r.kind === open.kind && r.id === open.id) : undefined;
  const filters = INBOX_FILTERS.filter((f) => f !== "unassigned" || staff);

  // UX-AUD-102: at 200 % zoom or on a landscape phone the frame is ~450 px tall and the messages got ~85 px.
  // Below 30rem the inbox stops shrinking and the page scrolls instead.
  return (
    <div className="flex h-[calc(100dvh-3.5rem-4rem-env(safe-area-inset-bottom))] min-h-[30rem] flex-col md:h-[calc(100dvh-3.5rem)] md:flex-row">
      <section
        aria-label={t("listLabel")}
        className={cn("flex min-h-0 flex-col border-default md:w-[22rem] md:shrink-0 md:border-e", open && "hidden md:flex")}
      >
        <div className="space-y-3 border-b border-default p-3">
          <h1 className="text-xl font-semibold text-default">{t("title")}</h1>
          <div role="group" aria-label={t("filtersLabel")} className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => set({ filter: f, open: null })}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  filter === f ? "border-transparent bg-brand-solid text-on-brand" : "border-default bg-surface text-default hover:bg-subtle",
                )}
              >
                {t(`filters.${f}`)}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              type="search"
              aria-label={t("search")}
              placeholder={t("search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="ps-8"
              dir="auto"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <InboxList
            query={list}
            rows={rows}
            open={open}
            empty={q ? t("emptySearch") : t(`empty.${filter}`)}
            onOpen={(r) => set({ open: { kind: r.kind, id: r.id } })}
          />
        </div>
      </section>

      <section aria-label={t("conversationLabel")} className={cn("flex min-h-0 flex-1 flex-col bg-canvas", !open && "hidden md:flex")}>
        {!open ? (
          <div className="m-auto p-6">
            <EmptyState icon={<Inbox />} title={t("pick.title")} description={t("pick.body")} />
          </div>
        ) : open.kind === "whatsapp" ? (
          <WhatsAppConversation
            key={open.id}
            orgId={orgId}
            sessionId={open.id}
            listRow={openRow}
            listLoading={list.isPending}
            onBack={() => set({ open: null })}
          />
        ) : (
          <ThreadConversation key={open.id} orgId={orgId} threadId={open.id} row={openRow} onBack={() => set({ open: null })} />
        )}
      </section>
    </div>
  );
}

/* ── List ────────────────────────────────────────────────────────────────── */

type ListQuery = { isPending: boolean; error: unknown; refetch: () => unknown; hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };

function InboxList({ query, rows, open, empty, onOpen }: { query: ListQuery; rows: InboxRow[]; open: Open; empty: string; onOpen: (r: InboxRow) => void }) {
  const t = useTranslations("inbox");
  if (query.isPending) return <div className="p-3"><SkeletonRows rows={6} /></div>;
  if (query.error) return <div className="p-3"><ErrorState error={query.error} onRetry={() => query.refetch()} /></div>;
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-sm text-muted">{empty}</p>;
  return (
    <>
      <ul className="divide-y divide-default">
        {rows.map((r) => (
          <li key={`${r.kind}:${r.id}`}>
            <InboxRowButton row={r} current={open?.kind === r.kind && open.id === r.id} onOpen={() => onOpen(r)} />
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <div className="p-3">
          <Button variant="secondary" className="w-full" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {t("loadMore")}
          </Button>
        </div>
      )}
    </>
  );
}

function personName(c: InboxRow["contact"], t: ReturnType<typeof useTranslations<"inbox">>, kind: InboxRow["kind"]) {
  if (c.name) return <bdi>{c.name}</bdi>;
  if (c.phone) return <bdi dir="ltr">{formatPhone(c.phone)}</bdi>;
  return kind === "thread" ? t("anonymous") : t("unknownPerson");
}

function InboxRowButton({ row: r, current, onOpen }: { row: InboxRow; current: boolean; onOpen: () => void }) {
  const t = useTranslations("inbox");
  const locale = useLocale() as AppLocale;
  const [now] = useState(() => new Date());
  const unread = r.unread_count > 0;
  const at = r.last_message?.at;
  const handler =
    r.kind === "thread"
      ? null
      : r.controller === "ai"
        ? t("row.ai")
        : r.controller === "agent"
          ? r.controlled_by?.name
            ? t("row.handledBy", { name: r.controlled_by.name })
            : t("row.team")
          : r.controller === "blocked"
            ? t("row.blocked")
            : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={current ? "true" : undefined}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
        current && "bg-brand-subtle",
      )}
    >
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted">
        {(r.contact.name || "?").trim().charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("truncate text-sm text-default", unread ? "font-semibold" : "font-medium")}>{personName(r.contact, t, r.kind)}</span>
          {at && (
            <time dateTime={at} className="shrink-0 text-xs text-muted">
              {formatRelative(at, { locale, now })}
            </time>
          )}
        </span>
        {r.kind === "thread" && r.subject && (
          <span className="mt-0.5 block truncate text-xs font-medium text-default" dir="auto">
            {r.subject}
          </span>
        )}
        <span className="mt-0.5 flex items-center gap-2">
          {/* UX-AUD-100: the preview truncates in its own direction, so an English message in an Urdu or
              Arabic inbox loses its end, not its start. */}
          <span className={cn("flex min-w-0 flex-1 gap-1 text-xs", unread ? "text-default" : "text-muted")}>
            {r.last_message ? (
              <>
                {r.last_message.direction === "out" && <span className="shrink-0 text-muted">{t("row.sent")} </span>}
                <bdi dir="auto" className="block min-w-0 truncate">
                  {!r.last_message.preview || r.last_message.preview === PHOTO_ONLY ? t("row.attachment") : r.last_message.preview}
                </bdi>
              </>
            ) : (
              <span className="truncate">{t("noMessages")}</span>
            )}
          </span>
          {unread && (
            <span className="shrink-0 rounded-full bg-brand-solid px-1.5 text-[11px] font-semibold text-on-brand">
              <span aria-hidden>{r.unread_count}</span>
              <span className="sr-only">{t("row.unread", { count: r.unread_count })}</span>
            </span>
          )}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          {/* UX-J7: a person asking for someone is the most urgent state; it says more than "Needs reply". */}
          {r.handoff_requested_at && r.controller !== "agent" ? (
            <StatusBadge tone="warning" label={t("row.askedForPerson")} />
          ) : (
            r.needs_reply && <StatusBadge tone="warning" label={t("row.needsReply")} />
          )}
          {r.kind === "thread" && <StatusBadge tone="neutral" label={t("row.enquiry")} />}
          {r.kind === "thread" && r.status && r.status !== "open" && (
            <StatusBadge tone="neutral" label={t.has(`threadStatus.${r.status}`) ? t(`threadStatus.${r.status}` as "threadStatus.closed") : r.status} />
          )}
          {r.opted_out && <StatusBadge tone="danger" label={t("row.optedOut")} />}
          {/* One run of text: the dot stands between two things and never starts a line (UX-AUD-008). */}
          <span className="min-w-0 text-[11px] text-muted">
            {handler && (
              <>
                {r.controller === "ai" && <Bot aria-hidden className="me-1 inline size-3 align-[-2px]" />}
                {handler}
                {"\u00a0· "}
              </>
            )}
            {r.assigned_agent ? (r.assigned_agent.name ? t("row.agent", { name: r.assigned_agent.name }) : t("row.agentAssigned")) : t("row.unassigned")}
          </span>
        </span>
      </span>
    </button>
  );
}

/* ── Conversations ───────────────────────────────────────────────────────── */

function ConversationHeader({ title, subtitle, onBack, actions }: { title: React.ReactNode; subtitle?: React.ReactNode; onBack: () => void; actions?: React.ReactNode }) {
  const t = useTranslations("inbox");
  return (
    <header className="flex items-center gap-2 border-b border-default bg-surface px-3 py-2.5">
      <Button variant="ghost" size="sm" className="md:hidden" onClick={onBack} aria-label={t("back")}>
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      </Button>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-sm font-semibold text-default">{title}</h2>
        {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
      </div>
      {actions}
    </header>
  );
}

/**
 * A WhatsApp conversation, shown through its lead (messages, state, replies). The row comes from
 * the list, or is read on its own when a link opens one that isn't loaded (FBG-064).
 */
function WhatsAppConversation({ orgId, sessionId, listRow, listLoading, onBack }: { orgId: string; sessionId: string; listRow?: InboxRow; listLoading: boolean; onBack: () => void }) {
  const t = useTranslations("inbox");
  const canBook = useCapabilities().has("calendar.manage_own");
  const single = useConversation(orgId, sessionId, !listRow && !listLoading);
  const row = listRow ?? single.data;
  const leadId = row?.lead_id ?? "";
  const lead = useLead(orgId, leadId, Boolean(leadId));
  const log = useLeadMessages(orgId, leadId, Boolean(leadId));
  const messages = useMemo(() => oldestFirst(log.data?.pages), [log.data]);
  const markRead = useMarkConversationRead(orgId);
  const { mutate } = markRead;
  // Opening marks it read for me — once per newest message, not on every refetch.
  const marked = useRef("");
  const unread = (row?.unread_count ?? 0) > 0;
  const stamp = `${row?.id}|${row?.last_message?.at ?? ""}`;
  useEffect(() => {
    if (row && unread && marked.current !== stamp) {
      marked.current = stamp;
      mutate(row.id);
    }
  }, [row, unread, stamp, mutate]);

  if (!row) {
    const missing = single.error && toApiError(single.error).kind === "not_found";
    return listLoading || single.isPending ? (
      <div className="p-4"><SkeletonRows rows={4} /></div>
    ) : !missing ? (
      <>
        <ConversationHeader onBack={onBack} title={t("conversationLabel")} />
        <div className="p-4"><ErrorState error={single.error} onRetry={() => single.refetch()} /></div>
      </>
    ) : (
      <>
        <ConversationHeader onBack={onBack} title={t("notListed.title")} />
        <div className="m-auto p-6">
          <EmptyState icon={<Inbox />} title={t("notListed.title")} description={t("notListed.body")} />
        </div>
      </>
    );
  }
  const c = row.contact;
  return (
    <>
      <ConversationHeader
        onBack={onBack}
        title={personName(c, t, "whatsapp")}
        subtitle={c.name && c.phone ? <bdi dir="ltr">{formatPhone(c.phone)}</bdi> : c.contact_withheld ? t("phoneWithheld") : undefined}
        actions={
          leadId ? (
            <div className="flex flex-wrap gap-2">
              {canBook && (
                // Icon-only on phones so the person's name keeps the room (UX-J8, 390 px walk).
                <Link
                  href={`/w/${orgId}/calendar?book=${encodeURIComponent(leadId)}`}
                  className={buttonClasses("secondary", "sm")}
                  aria-label={t("bookViewing")}
                  title={t("bookViewing")}
                >
                  <CalendarPlus aria-hidden className="size-4" />
                  <span aria-hidden className="hidden sm:inline">
                    {t("bookViewing")}
                  </span>
                </Link>
              )}
              <Link href={`/w/${orgId}/leads/${encodeURIComponent(leadId)}`} className={buttonClasses("secondary", "sm")}>
                {t("openLead")}
              </Link>
            </div>
          ) : null
        }
      />
      {leadId ? (
        <>
          <MessageLog
            loading={log.isPending}
            error={log.error}
            onRetry={() => log.refetch()}
            messages={messages}
            older={log.hasNextPage ? { loading: log.isFetchingNextPage, load: () => log.fetchNextPage() } : null}
            render={(m) => <Bubble m={m} />}
          />
          <WhatsAppReply orgId={orgId} lead={lead.data} messages={messages} hasOlder={Boolean(log.hasNextPage)} loading={lead.isPending || log.isPending} />
        </>
      ) : (
        <>
          <div className="m-auto p-6">
            <EmptyState icon={<Inbox />} title={t("noLead.title")} description={t("noLead.body")} />
          </div>
          <ReadOnlyFooter text={t("reply.noLead")} />
        </>
      )}
    </>
  );
}

function ThreadConversation({ orgId, threadId, row, onBack }: { orgId: string; threadId: string; row?: InboxRow; onBack: () => void }) {
  const t = useTranslations("inbox");
  const detail = useThread(orgId, threadId, true);
  const thread = detail.data;
  const query = useThreadMessages(orgId, threadId);
  const markRead = useMarkThreadRead(orgId);
  const unread = (row?.unread_count ?? 0) > 0 || Boolean(thread?.unread);
  const lastAt = row?.last_message?.at ?? thread?.last_message_at ?? "";
  const { mutate } = markRead;
  // Opening an unread thread marks it read (the server stamps the reader's side) — once per
  // newest message, so a dev re-run of the effect or a refetch doesn't post it again.
  const marked = useRef("");
  useEffect(() => {
    const at = `${threadId}|${lastAt}`;
    if (unread && marked.current !== at) {
      marked.current = at;
      mutate(threadId);
    }
  }, [unread, threadId, lastAt, mutate]);
  const messages = useMemo(() => [...(query.data?.pages.flatMap((p) => p.items) ?? [])].reverse(), [query.data]);
  const toast = useToast();
  const close = useCloseThread(orgId, threadId);
  const [confirmClose, setConfirmClose] = useState(false);
  return (
    <>
      <ConversationHeader
        onBack={onBack}
        title={thread?.counterpart.name ? <bdi>{thread.counterpart.name}</bdi> : row?.contact.name ? <bdi>{row.contact.name}</bdi> : t("anonymous")}
        subtitle={thread || row?.subject ? <bdi dir="auto">{thread?.subject ?? row?.subject}</bdi> : undefined}
        actions={
          thread && (
            <>
              {thread.status === "open" && (
                <Button variant="secondary" size="sm" onClick={() => setConfirmClose(true)}>
                  {t("reply.close")}
                </Button>
              )}
              <ThreadMenu orgId={orgId} thread={thread} />
            </>
          )
        }
      />
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={t("reply.closeTitle")}
        description={t("reply.closeBody")}
        confirmLabel={t("reply.close")}
        cancelLabel={t("reply.cancel")}
        onConfirm={() =>
          close.mutateAsync().then(() => toast({ tone: "success", title: t("reply.closed") }))
        }
      />
      {thread && <SharingBar orgId={orgId} thread={thread} />}
      <MessageLog
        loading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        messages={messages}
        older={query.hasNextPage ? { loading: query.isFetchingNextPage, load: () => query.fetchNextPage() } : null}
        render={(m) => <ThreadBubble threadId={threadId} m={m} />}
      />
      <ThreadReply orgId={orgId} thread={thread} />
    </>
  );
}

function ReadOnlyFooter({ text }: { text: string }) {
  return <p className="border-t border-default bg-surface px-4 py-3 text-xs text-muted">{text}</p>;
}
