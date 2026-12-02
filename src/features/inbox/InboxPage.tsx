"use client";

/**
 * SCR-ORG-020/021 Inbox (FE-WA-001), two-tab fallback (FBG-005).
 *
 * `?tab=conversations|enquiries&open=<person (user) id or thread id>`. The
 * Conversations tab lists people among the caller's leads (contacts) — the
 * WhatsApp session list is empty for organizations today (FBG-059). Desktop: list and
 * conversation side by side; phones: the list, then the conversation with Back.
 * Lists poll every 30 s, an open conversation every 10 s (no realtime yet, FBG-006).
 * Read-only here: replying and taking over from the assistant are FE-WA-002.
 */
import { ArrowLeft, Inbox, Lock, Search } from "lucide-react";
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
import { Select } from "@/components/ui/Select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useLead } from "@/features/leads/api";
import { formatPhone, formatRelative, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { cn } from "@/lib/utils";
import {
  INBOX_TABS,
  oldestFirst,
  searchTerm,
  useContact,
  useContactMessages,
  useContacts,
  useMarkThreadRead,
  useThread,
  useThreadMessages,
  useThreads,
  type ContactRow,
  type InboxTab,
  type Thread,
} from "./api";
import { Bubble, MessageLog, ThreadBubble } from "./MessageLog";
import { ThreadReply, WhatsAppReply } from "./Reply";
import { useCloseThread } from "./reply-api";

export function InboxPage({ orgId }: { orgId: string }) {
  const t = useTranslations("inbox");
  const caps = useCapabilities();
  if (!caps.has("inbox.view_all") && !caps.has("inbox.view_assigned")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      </div>
    );
  }
  return <InboxScreen orgId={orgId} />;
}

function useInboxParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const raw = search.get("tab");
  const tab: InboxTab = (INBOX_TABS as readonly string[]).includes(raw ?? "") ? (raw as InboxTab) : "conversations";
  const open = search.get("open");
  const set = (next: { tab?: InboxTab; open?: string | null }) => {
    const p = new URLSearchParams(search.toString());
    if (next.tab) {
      if (next.tab === "conversations") p.delete("tab");
      else p.set("tab", next.tab);
    }
    if (next.open !== undefined) {
      if (next.open) p.set("open", next.open);
      else p.delete("open");
    }
    const qs = p.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { tab, open, set };
}

function InboxScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("inbox");
  const { tab, open, set } = useInboxParams();
  const [query, setQuery] = useState("");
  const search = searchTerm(useDeferredValue(query));
  const contacts = useContacts(orgId, search, tab === "conversations");
  const threads = useThreads(orgId, tab === "enquiries");
  const people = contacts.data?.pages.flatMap((p) => p.items) ?? [];
  const threadRows = threads.data?.pages.flatMap((p) => p.items) ?? [];
  const openPerson = tab === "conversations" ? people.find((c) => c.id === open) : undefined;
  const openThread = tab === "enquiries" ? threadRows.find((x) => x.id === open) : undefined;
  const unreadThreads = threadRows.filter((x) => x.unread).length;

  return (
    <div className="flex h-[calc(100dvh-3.5rem-4rem-env(safe-area-inset-bottom))] flex-col md:h-[calc(100dvh-3.5rem)] md:flex-row">
      <section
        aria-label={t("listLabel")}
        className={cn("flex min-h-0 flex-col border-default md:w-[22rem] md:shrink-0 md:border-e", open && "hidden md:flex")}
      >
        <Tabs value={tab} onValueChange={(v) => set({ tab: v as InboxTab, open: null })} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-3 border-b border-default p-3">
            <h1 className="text-xl font-semibold text-default">{t("title")}</h1>
            <TabsList aria-label={t("tabsLabel")} className="w-full">
              <TabsTrigger value="conversations" className="flex-1">{t("tabs.conversations")}</TabsTrigger>
              <TabsTrigger value="enquiries" className="flex-1">
                {t("tabs.enquiries")}
                {unreadThreads > 0 && <span className="ms-1.5 rounded-full bg-brand-solid px-1.5 text-[11px] text-on-brand">{unreadThreads}</span>}
              </TabsTrigger>
            </TabsList>
            {tab === "conversations" && (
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
            )}
          </div>
          <TabsContent value="conversations" className="mt-0 min-h-0 flex-1 overflow-y-auto focus-visible:outline-none">
            <PeopleList query={contacts} rows={people} open={open} searching={Boolean(search)} onOpen={(id) => set({ open: id })} />
          </TabsContent>
          <TabsContent value="enquiries" className="mt-0 min-h-0 flex-1 overflow-y-auto focus-visible:outline-none">
            <ThreadList query={threads} rows={threadRows} open={open} onOpen={(id) => set({ open: id })} />
          </TabsContent>
        </Tabs>
      </section>

      <section aria-label={t("conversationLabel")} className={cn("flex min-h-0 flex-1 flex-col bg-canvas", !open && "hidden md:flex")}>
        {!open ? (
          <div className="m-auto p-6">
            <EmptyState icon={<Inbox />} title={t("pick.title")} description={t("pick.body")} />
          </div>
        ) : tab === "conversations" ? (
          <PersonConversation key={open} orgId={orgId} userId={open} row={openPerson} onBack={() => set({ open: null })} />
        ) : (
          <ThreadConversation key={open} orgId={orgId} threadId={open} thread={openThread} onBack={() => set({ open: null })} />
        )}
      </section>
    </div>
  );
}

/* ── Lists ───────────────────────────────────────────────────────────────── */

type ListQuery = { isPending: boolean; error: unknown; refetch: () => unknown; hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };

function ListShell({ query, empty, children }: { query: ListQuery; empty: string | null; children: React.ReactNode }) {
  const t = useTranslations("inbox");
  if (query.isPending) return <div className="p-3"><SkeletonRows rows={6} /></div>;
  if (query.error) return <div className="p-3"><ErrorState error={query.error} onRetry={() => query.refetch()} /></div>;
  if (empty) return <p className="px-4 py-8 text-center text-sm text-muted">{empty}</p>;
  return (
    <>
      {children}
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

function PeopleList({
  query,
  rows,
  open,
  searching,
  onOpen,
}: {
  query: ListQuery;
  rows: ContactRow[];
  open: string | null;
  searching: boolean;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("inbox");
  const locale = useLocale() as AppLocale;
  const [now] = useState(() => new Date());
  return (
    <ListShell query={query} empty={rows.length === 0 ? (searching ? t("emptySearch") : t("emptyConversations")) : null}>
      <ul className="divide-y divide-default">
        {rows.map((c) => {
          const at = c.last_contacted_at ?? c.last_lead_at;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpen(c.id)}
                aria-current={open === c.id ? "true" : undefined}
                className={cn("flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", open === c.id && "bg-brand-subtle")}
              >
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted">
                  {(c.name || "?").trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium text-default">
                      {c.name ? <bdi>{c.name}</bdi> : c.phone ? <bdi dir="ltr">{formatPhone(c.phone)}</bdi> : t("unknownPerson")}
                    </span>
                    {at && (
                      <time dateTime={at} className="shrink-0 text-xs text-muted">
                        {formatRelative(at, { locale, now })}
                      </time>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {c.name && c.phone ? <><bdi dir="ltr">{formatPhone(c.phone)}</bdi> · </> : null}
                    {c.contact_withheld ? `${t("phoneWithheld")} · ` : null}
                    {t("openLeads", { count: c.open_leads })}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </ListShell>
  );
}

function ThreadList({ query, rows, open, onOpen }: { query: ListQuery; rows: Thread[]; open: string | null; onOpen: (id: string) => void }) {
  const t = useTranslations("inbox");
  const locale = useLocale() as AppLocale;
  const [now] = useState(() => new Date());
  return (
    <ListShell query={query} empty={rows.length === 0 ? t("emptyEnquiries") : null}>
      <ul className="divide-y divide-default">
        {rows.map((x) => (
          <li key={x.id}>
            <button
              type="button"
              onClick={() => onOpen(x.id)}
              aria-current={open === x.id ? "true" : undefined}
              className={cn("flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", open === x.id && "bg-brand-subtle")}
            >
              <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", x.unread ? "bg-brand-solid" : "bg-transparent")} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-sm text-default", x.unread ? "font-semibold" : "font-medium")}>
                    {x.counterpart.name ? <bdi>{x.counterpart.name}</bdi> : t("anonymous")}
                  </span>
                  {x.last_message_at && (
                    <time dateTime={x.last_message_at} className="shrink-0 text-xs text-muted">
                      {formatRelative(x.last_message_at, { locale, now })}
                    </time>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted" dir="auto">{x.subject}</span>
                {x.unread && <span className="sr-only">{t("unread")}</span>}
              </span>
              {x.status !== "open" && <StatusBadge tone="neutral" label={t.has(`threadStatus.${x.status}`) ? t(`threadStatus.${x.status}` as "threadStatus.closed") : x.status} />}
            </button>
          </li>
        ))}
      </ul>
    </ListShell>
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

function PersonConversation({ orgId, userId, row, onBack }: { orgId: string; userId: string; row?: ContactRow; onBack: () => void }) {
  const t = useTranslations("inbox");
  const tIntent = useTranslations("lead.intents");
  const person = useContact(orgId, userId);
  const log = useContactMessages(orgId, userId);
  const leads = person.data?.leads ?? [];
  const name = person.data?.name ?? row?.name;
  const phone = person.data?.phone ?? row?.phone;
  const messages = useMemo(() => oldestFirst(log.data?.pages), [log.data]);
  // Replies are sent for one lead (the newest unless picked); it carries the WhatsApp session.
  const [picked, setPicked] = useState<string | null>(null);
  const leadId = picked ?? leads[0]?.id ?? "";
  const lead = useLead(orgId, leadId, Boolean(leadId));
  return (
    <>
      <ConversationHeader
        onBack={onBack}
        title={name ? <bdi>{name}</bdi> : phone ? <bdi dir="ltr">{formatPhone(phone)}</bdi> : t("unknownPerson")}
        subtitle={name && phone ? <bdi dir="ltr">{formatPhone(phone)}</bdi> : person.data?.contact_withheld ? t("phoneWithheld") : undefined}
        actions={
          leadId ? (
            <Link href={`/w/${orgId}/leads/${encodeURIComponent(leadId)}`} className={buttonClasses("secondary", "sm")}>
              {leads.length > 1 ? t("openLeadOf", { count: leads.length }) : t("openLead")}
            </Link>
          ) : null
        }
      />
      <MessageLog
        loading={log.isPending}
        error={log.error}
        onRetry={() => log.refetch()}
        messages={messages}
        older={log.hasNextPage ? { loading: log.isFetchingNextPage, load: () => log.fetchNextPage() } : null}
        render={(m) => <Bubble m={m} />}
      />
      {person.data && leads.length === 0 ? (
        <ReadOnlyFooter text={t("reply.noLead")} />
      ) : (
        <WhatsAppReply
          orgId={orgId}
          lead={lead.data}
          messages={messages}
          hasOlder={Boolean(log.hasNextPage)}
          loading={person.isPending || lead.isPending || log.isPending}
          leadPicker={
            leads.length > 1 ? (
              <Select
                aria-label={t("reply.forLead")}
                value={leadId}
                onValueChange={setPicked}
                options={leads.map((l) => ({
                  value: l.id,
                  label: [l.intent ? (tIntent.has(l.intent) ? tIntent(l.intent as "buy") : l.intent) : null, l.stage?.name ?? l.status]
                    .filter(Boolean)
                    .join(" · "),
                }))}
              />
            ) : null
          }
        />
      )}
    </>
  );
}

function ThreadConversation({ orgId, threadId, thread: listed, onBack }: { orgId: string; threadId: string; thread?: Thread; onBack: () => void }) {
  const t = useTranslations("inbox");
  const detail = useThread(orgId, threadId, !listed);
  const thread = listed ?? detail.data;
  const query = useThreadMessages(orgId, threadId);
  const markRead = useMarkThreadRead(orgId);
  const unread = thread?.unread;
  const lastAt = thread?.last_message_at ?? "";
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
        title={thread?.counterpart.name ? <bdi>{thread.counterpart.name}</bdi> : t("anonymous")}
        subtitle={thread ? <bdi dir="auto">{thread.subject}</bdi> : undefined}
        actions={
          thread?.status === "open" ? (
            <Button variant="secondary" size="sm" onClick={() => setConfirmClose(true)}>
              {t("reply.close")}
            </Button>
          ) : null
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
      {thread && !thread.contacts_shared && <p className="border-b border-default bg-surface px-4 py-2 text-xs text-muted">{t("notShared")}</p>}
      <MessageLog
        loading={query.isPending}
        error={query.error}
        onRetry={() => query.refetch()}
        messages={messages}
        older={query.hasNextPage ? { loading: query.isFetchingNextPage, load: () => query.fetchNextPage() } : null}
        render={(m) => <ThreadBubble m={m} />}
      />
      <ThreadReply orgId={orgId} thread={thread} />
    </>
  );
}

function ReadOnlyFooter({ text }: { text: string }) {
  return <p className="border-t border-default bg-surface px-4 py-3 text-xs text-muted">{text}</p>;
}
