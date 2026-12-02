"use client";

/**
 * SCR-ORG-004 Notifications (FE-CRM-007, first part): the signed-in person's notifications,
 * grouped by day, All / Unread, mark one or all read, load more. Text only: rows carry no
 * target to open (FBG-007), so nothing pretends to be a link.
 */
import { Bell, CheckCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/api/errors";
import { dayKey, formatDateTime, formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { useMarkRead, useNotificationList, type Notification } from "./api";

const TABS = ["all", "unread"] as const;

export function NotificationsPage() {
  const t = useTranslations("notificationCenter");
  const [tab, setTab] = useTabParam(TABS);
  const all = useNotificationList(false);
  const unread = all.data?.pages[0]?.unread ?? 0;
  const markRead = useMarkRead();
  const toast = useToast();
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        <Button
          variant="secondary"
          icon={<CheckCheck aria-hidden className="size-4" />}
          disabled={unread === 0}
          loading={markRead.isPending && markRead.variables === undefined}
          onClick={() =>
            markRead.mutate(undefined, {
              onSuccess: () => toast({ tone: "success", title: t("allMarked") }),
              onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
            })
          }
        >
          {t("markAll")}
        </Button>
      </header>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label={t("tabsLabel")}>
          <TabsTrigger value="all">{t("tabs.all")}</TabsTrigger>
          <TabsTrigger value="unread">{unread > 0 ? t("tabs.unreadCount", { count: unread }) : t("tabs.unread")}</TabsTrigger>
        </TabsList>
        <TabsContent value="all">
          <List unreadOnly={false} />
        </TabsContent>
        <TabsContent value="unread">
          <List unreadOnly />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function List({ unreadOnly }: { unreadOnly: boolean }) {
  const t = useTranslations("notificationCenter");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const q = useNotificationList(unreadOnly);
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const rows = q.data.pages.flatMap((p) => p.items);
  if (rows.length === 0)
    return <EmptyState icon={<Bell />} title={unreadOnly ? t("emptyUnread.title") : t("empty.title")} description={unreadOnly ? t("emptyUnread.body") : t("empty.body")} />;

  // Day groups in the viewer's time zone (rows arrive newest first).
  const groups: Array<{ key: string; rows: Notification[] }> = [];
  for (const n of rows) {
    const key = dayKey(n.created_at, timeZone);
    if (groups.at(-1)?.key !== key) groups.push({ key, rows: [] });
    groups.at(-1)!.rows.push(n);
  }
  return (
    <div className="space-y-4">
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={`day-${unreadOnly ? "u" : "a"}-${g.key}`}>
          <h2 id={`day-${unreadOnly ? "u" : "a"}-${g.key}`} className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {formatDayLong(g.rows[0]!.created_at, { locale, timeZone })}
          </h2>
          <Card>
            <ul className="divide-y divide-default">
              {g.rows.map((n) => (
                <NotificationRow key={n.id} n={n} time={formatTime(n.created_at, { locale, timeZone })} full={formatDateTime(n.created_at, { locale, timeZone, withZone: true })} />
              ))}
            </ul>
          </Card>
        </section>
      ))}
      {q.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="secondary" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            {t("more")}
          </Button>
        </div>
      )}
    </div>
  );
}

export function NotificationRow({ n, time, full, compact = false }: { n: Notification; time: string; full: string; compact?: boolean }) {
  const t = useTranslations("notificationCenter");
  const markRead = useMarkRead();
  return (
    <li className={cn("flex items-start gap-3", compact ? "px-3 py-2.5" : "px-4 py-3", !n.is_read && "bg-brand-subtle")}>
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-brand-solid")} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm text-default", !n.is_read && "font-semibold")} dir="auto">
          {!n.is_read && <span className="sr-only">{t("unreadPrefix")} </span>}
          {n.title}
        </p>
        {n.message && (
          <p className={cn("mt-0.5 whitespace-pre-line break-words text-sm text-muted", compact && "line-clamp-2")} dir="auto">
            {n.message}
          </p>
        )}
        <p className="mt-1 text-xs text-muted">
          <time dateTime={n.created_at} title={full}>
            {time}
          </time>
        </p>
      </div>
      {!n.is_read && (
        <Button variant="ghost" size="sm" onClick={() => markRead.mutate([n.id])} aria-label={t("markOneFor", { title: n.title })}>
          {t("markOne")}
        </Button>
      )}
    </li>
  );
}
