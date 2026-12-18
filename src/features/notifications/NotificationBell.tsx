"use client";

/**
 * Header bell for /w (SCR-ORG-000) and the console (FE-ADMIN-019): unread count, the newest few,
 * mark all read, link to the full page. Opening does not mark anything read (the legacy bell did,
 * which hid what was new).
 */
import { Bell } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { formatDateTime, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { PresentRows } from "@/components/ui/Presence";
import { NotificationRow, useConsoleLinks, useWorkspaceLinks, type LinkFor } from "./NotificationsPage";
import { useBell, useMarkRead } from "./api";

export function NotificationBell({ orgId }: { orgId: string }) {
  return <BellView orgId={orgId} linkFor={useWorkspaceLinks(orgId)} allHref={`/w/${orgId}/notifications`} />;
}

export function ConsoleNotificationBell() {
  return <BellView linkFor={useConsoleLinks()} allHref="/admin/notifications" />;
}

/** In `/moderation` (UX-AUD-071): a market moderator may have no other workspace with a bell. */
export function ModerationNotificationBell() {
  return <BellView linkFor={useConsoleLinks()} allHref="/moderation/notifications" />;
}

function BellView({ orgId, linkFor, allHref }: { orgId?: string; linkFor: LinkFor; allHref: string }) {
  const t = useTranslations("notificationCenter");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const [open, setOpen] = useState(false);
  const bell = useBell(orgId);
  const markRead = useMarkRead(orgId);
  const unread = bell.data?.unread_count ?? 0;
  const rows = bell.data?.results ?? [];
  const badge = unread > 99 ? "99+" : formatNumber(unread, { locale });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread > 0 ? t("bellUnread", { count: unread }) : t("bell")}
          className="relative inline-flex size-10 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <Bell aria-hidden className="size-5" />
          {unread > 0 && (
            <span aria-hidden className="absolute end-1 top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-danger-solid px-1 text-[10px] font-bold leading-4 text-on-brand">
              {badge}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between gap-2 border-b border-default px-3 py-2">
          <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
          <Button variant="ghost" size="sm" disabled={unread === 0} onClick={() => markRead.mutate(undefined)}>
            {t("markAll")}
          </Button>
        </div>
        {bell.isPending ? (
          <p className="px-3 py-6 text-center text-sm text-muted">{t("loading")}</p>
        ) : bell.error ? (
          <p className="px-3 py-6 text-center text-sm text-danger-fg">{t("loadFailed")}</p>
        ) : rows.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted">{t("empty.title")}</p>
        ) : (
          <ul className={cn("max-h-[60dvh] divide-y divide-default overflow-y-auto")} aria-label={t("recent")}>
            <PresentRows items={rows} getKey={(n) => String(n.id)}>
              {(n, presence) => (
              <NotificationRow
                presence={presence}
                n={n}
                orgId={orgId}
                link={linkFor(n)}
                compact
                onOpen={() => setOpen(false)}
                time={formatRelative(n.created_at, { locale, timeZone })}
                full={formatDateTime(n.created_at, { locale, timeZone, withZone: true })}
              />
            )}
            </PresentRows>
          </ul>
        )}
        <div className="border-t border-default px-3 py-2 text-center">
          <Link href={allHref} onClick={() => setOpen(false)} className="text-sm font-medium text-brand-fg hover:underline">
            {t("seeAll")}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
