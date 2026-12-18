"use client";

/**
 * SCR-ORG-004 Notifications (FE-CRM-007) and SCR-ADM-047 (FE-ADMIN-019): the signed-in person's
 * notifications, grouped by day, All / Unread, mark one or all read, load more. Where a row
 * opens comes from a resolver (`LinkFor`): in a workspace a `path` mapping to a /w screen
 * (links.ts) opens it and rows of another organization are labelled with it; the console has
 * its own resolver. Opening a row marks it read. Message text loses its WhatsApp marks.
 */
import { Bell, CheckCheck } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { dayKey, formatDateTime, formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { PendingActions } from "@/features/pending-actions";
import { requiredCapability } from "@/features/admin/sections";
import { moderationScope } from "@/lib/permissions/capabilities";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { presenceClass, type Presence } from "@/lib/motion";
import { PresentRows } from "@/components/ui/Presence";
import { useMarkRead, useNotificationList, type Notification } from "./api";
import { consoleNotificationHref, eventKey, isLocalizedEvent, notificationHref, plainMessage } from "./links";

/** Where a row opens (null: not a link) and, when it isn't the place being shown, where it's from. */
export type NotificationLink = { href: string | null; place?: string };
export type LinkFor = (n: Notification) => NotificationLink;

/** In `/w/{orgId}`: the notification's workspace when the person belongs to it, labelled when it isn't this one. */
export function useWorkspaceLinks(orgId: string): LinkFor {
  const session = useSession().data;
  const memberships = session?.memberships;
  const ids = memberships?.map((m) => m.organization.id) ?? [];
  const canModerate = !!session && moderationScope(session).length > 0; // "*" or a list of markets
  return (n) => ({
    href: notificationHref(n, orgId, ids, canModerate),
    place: n.organization_id && n.organization_id !== orgId ? memberships?.find((m) => m.organization.id === n.organization_id)?.organization.name : undefined,
  });
}

/**
 * In the console: moderation for moderators, console pages the person can open (platform alerts), the
 * person's own workspaces, labelled with the organization.
 */
export function useConsoleLinks(): LinkFor {
  const session = useSession().data;
  const caps = useCapabilities();
  const canOpenConsole = (path: string) => caps.has(requiredCapability(path));
  const memberships = session?.memberships;
  const scope = session ? moderationScope(session) : [];
  const canModerate = scope === "*" || scope.length > 0;
  const ids = memberships?.map((m) => m.organization.id) ?? [];
  return (n) => ({
    href: consoleNotificationHref(n, ids, canModerate, canOpenConsole),
    place: n.organization_id ? memberships?.find((m) => m.organization.id === n.organization_id)?.organization.name : undefined,
  });
}

const TABS = ["all", "unread"] as const;
type Variant = "workspace" | "console" | "moderation";

export function NotificationsPage({ orgId }: { orgId: string }) {
  return <NotificationCenter linkFor={useWorkspaceLinks(orgId)} orgId={orgId} />;
}

/**
 * `console`: the platform console's wording (what admins are sent differs from a workspace's). `orgId`: the workspace
 * shown — without it, everything the person was sent.
 */
export function NotificationCenter({ linkFor, orgId, variant = "workspace" }: { linkFor: LinkFor; orgId?: string; variant?: Variant }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("notificationCenter");
  const [tab, setTab] = useTabParam(TABS);
  const all = useNotificationList(false, orgId);
  const unread = all.data?.pages[0]?.unread ?? 0;
  const markRead = useMarkRead(orgId);
  const toast = useToast();
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{variant === "console" ? t("console.subtitle") : t("subtitle")}</p>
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
      <PendingActions />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label={t("tabsLabel")}>
          <TabsTrigger value="all">{t("tabs.all")}</TabsTrigger>
          <TabsTrigger value="unread">{unread > 0 ? t("tabs.unreadCount", { count: unread }) : t("tabs.unread")}</TabsTrigger>
        </TabsList>
        <TabsContent value="all">
          <List linkFor={linkFor} orgId={orgId} variant={variant} unreadOnly={false} />
        </TabsContent>
        <TabsContent value="unread">
          <List linkFor={linkFor} orgId={orgId} variant={variant} unreadOnly />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function List({ linkFor, orgId, variant, unreadOnly }: { linkFor: LinkFor; orgId?: string; variant: Variant; unreadOnly: boolean }) {
  const t = useTranslations("notificationCenter");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const q = useNotificationList(unreadOnly, orgId);
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const rows = q.data.pages.flatMap((p) => p.items);
  if (rows.length === 0)
    return <EmptyState icon={<Bell />} title={unreadOnly ? t("emptyUnread.title") : t("empty.title")} description={unreadOnly ? t("emptyUnread.body") : variant === "workspace" ? t("empty.body") : t(`${variant}.emptyBody`)} />;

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
              <PresentRows items={g.rows} getKey={(n) => String(n.id)}>
                {(n, presence) => (
                  <NotificationRow presence={presence} n={n} orgId={orgId} link={linkFor(n)} time={formatTime(n.created_at, { locale, timeZone })} full={formatDateTime(n.created_at, { locale, timeZone, withZone: true })} />
                )}
              </PresentRows>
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

export function NotificationRow({
  n,
  orgId,
  link,
  time,
  full,
  compact = false,
  onOpen,
  presence = "stay",
}: {
  n: Notification;
  /** The workspace whose cached lists a "mark read" updates. */
  orgId?: string;
  link: NotificationLink;
  time: string;
  full: string;
  compact?: boolean;
  /** Called after a link is followed (the bell closes its popover). */
  onOpen?: () => void;
  /** Row motion (UX-AUD-009): a new notification fades in, a removed one out. */
  presence?: Presence;
}) {
  const t = useTranslations("notificationCenter");
  const markRead = useMarkRead(orgId);
  const { href, place: otherOrg } = link;
  // Platform alerts are written in English: a translated heading by event, their own words as the detail.
  // Rows written before backend s50 may still have no title.
  const ownTitle = plainMessage(n.title ?? "").trim();
  const localized = isLocalizedEvent(n.event) ? n.event : null;
  const heading = localized ? t(`event.${eventKey(localized)}`) : ownTitle || t("untitled");
  const detail = [localized ? ownTitle : "", plainMessage(n.message ?? "").trim()].filter(Boolean).join("\n");
  const title = (
    <>
      {!n.is_read && <span className="sr-only">{t("unreadPrefix")} </span>}
      {heading}
    </>
  );
  return (
    <li
      aria-hidden={presence === "exit" || undefined}
      className={cn("relative flex items-start gap-3", compact ? "px-3 py-2.5" : "px-4 py-3", !n.is_read && "bg-brand-subtle", href && "hover:bg-subtle", presenceClass(presence))}
    >
      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-brand-solid")} />
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm text-default", !n.is_read && "font-semibold")} dir="auto">
          {href ? (
            // Stretched link: the whole row opens the target; the Mark read button sits above it.
            <Link
              href={href}
              onClick={() => {
                if (!n.is_read) markRead.mutate([n.id]);
                onOpen?.();
              }}
              className="after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
            >
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        {detail && (
          <p className={cn("mt-0.5 whitespace-pre-line break-words text-sm text-muted", compact && "line-clamp-2")} dir="auto">
            {detail}
          </p>
        )}
        <p className="mt-1 text-xs text-muted">
          <time dateTime={n.created_at} title={full}>
            {time}
          </time>
          {otherOrg && (
            <>
              {" · "}
              <bdi>{t("inOrg", { org: otherOrg })}</bdi>
            </>
          )}
        </p>
      </div>
      {!n.is_read && (
        <Button variant="ghost" size="sm" className="relative" onClick={() => markRead.mutate([n.id])} aria-label={t("markOneFor", { title: heading })}>
          {t("markOne")}
        </Button>
      )}
    </li>
  );
}
