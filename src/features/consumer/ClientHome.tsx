"use client";

/**
 * SCR-AUTH-009 `/client`: a consumer signed in on the web. RealTron is WhatsApp-first for clients, so
 * this is not a dashboard: it points to WhatsApp, lists the person's own enquiries (the conversations
 * with listers that happen on the web, `threads/?side=user`), enquiries on listings the person owns as a
 * private seller or landlord (`side=responder`, KI-FE-179; shown only when there are some), their upcoming viewings
 * (UX-AUD-105; shown only when there are some, as a viewing is otherwise reachable only from a message link), and links to their account, privacy and
 * notification settings. Open organization invitations come first (UX-AUD-030). Anyone with a workspace is
 * sent there instead.
 *
 * The WhatsApp button uses the platform number (`NEXT_PUBLIC_WA_DEMO_NUMBER`), as the public listing
 * page does; the bootstrap names no organization number for consumers. Without it the button is hidden.
 */
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, LogOut, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { ClientInvites } from "@/features/account/ClientInvites";
import { PendingActions } from "@/features/pending-actions";
import { formatDayLong, formatRelative, formatTime, type AppLocale } from "@/lib/format";
import { signOut, useSession } from "@/lib/session/use-session";
import { homePathFor, workspacesFor } from "@/lib/session/workspaces";
import { ConsumerFrame, ConsumerLoading } from "./ConsumerFrame";
import { useUpcomingViewings } from "./api";
import { isWebThread, useMyThreads, type ThreadSide } from "./thread-api";
import { TONE } from "./ViewingPage";

const WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");

export function ClientHome() {
  const t = useTranslations("consumer.client");
  const router = useRouter();
  const qc = useQueryClient();
  const session = useSession();
  const s = session.data;
  const elsewhere = s ? !workspacesFor(s).some((w) => w.kind === "client") : false;

  useEffect(() => {
    if (session.isSuccess && !s) router.replace("/login?next=/client");
    else if (s && elsewhere) router.replace(homePathFor(s));
  }, [session.isSuccess, s, elsewhere, router]);

  if (session.isError) {
    return (
      <ConsumerFrame>
        <ErrorState variant="page" error={session.error} onRetry={() => void session.refetch()} />
      </ConsumerFrame>
    );
  }
  if (!s || elsewhere) return <ConsumerLoading />;

  const first = s.user.name?.trim().split(/\s+/)[0];
  return (
    <ConsumerFrame>
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-default">{first ? t("hello", { name: first }) : t("helloAnon")}</h1>
      </header>

      <ClientInvites />

      <Card className="space-y-4 p-5">
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand-fg">
            <MessageCircle className="size-5" />
          </span>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-default">{t("whatsappTitle")}</h2>
            <p className="text-sm text-muted">{t("whatsappBody")}</p>
          </div>
        </div>
        {WHATSAPP ? (
          <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "lg", "w-full sm:w-auto")}>
            <MessageCircle aria-hidden className="size-4" />
            {t("openWhatsapp")}
          </a>
        ) : (
          <p className="text-sm text-muted">{t("whatsappNoNumber")}</p>
        )}
      </Card>

      <PendingActions />

      <UpcomingViewings />

      <Enquiries side="responder" />

      <Enquiries side="user" />

      <nav aria-label={t("accountNav")}>
        <Card className="divide-y divide-default">
          {(
            [
              ["/account", "profile"],
              ["/account/notifications", "notifications"],
              ["/account/privacy", "privacy"],
              ["/account/security", "security"],
            ] as const
          ).map(([href, key]) => (
            <Link key={href} href={href} className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus">
              <span>
                <span className="block font-medium">{t(`links.${key}`)}</span>
                <span className="block text-muted">{t(`links.${key}Help`)}</span>
              </span>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted rtl:rotate-180" />
            </Link>
          ))}
        </Card>
      </nav>

      <Button
        variant="ghost"
        icon={<LogOut aria-hidden className="size-4" />}
        onClick={async () => {
          await signOut(qc);
          router.replace("/login");
        }}
      >
        {t("signOut")}
      </Button>
    </ConsumerFrame>
  );
}

/** UX-AUD-105: viewings still ahead, soonest first, each opening its page (change time, cancel, add to calendar). */
function UpcomingViewings() {
  const t = useTranslations("consumer");
  const locale = useLocale() as AppLocale;
  const list = useUpcomingViewings();
  const rows = list.data ?? [];
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="upcoming-viewings" className="space-y-3">
      <h2 id="upcoming-viewings" className="text-lg font-semibold text-default">
        {t("client.viewings")}
      </h2>
      <Card>
        <ul className="divide-y divide-default">
          {rows.map((v) => (
            <li key={v.id}>
              <Link
                href={`/viewings/${encodeURIComponent(v.id)}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
              >
                <span className="min-w-0 flex-1">
                  <bdi className="block truncate font-medium text-default">{v.title || t("viewing.untitled")}</bdi>
                  <span className="block text-sm text-muted">
                    {t("client.viewingWhen", {
                      day: formatDayLong(v.scheduled_at, { locale, timeZone: v.timezone }),
                      time: formatTime(v.scheduled_at, { locale, timeZone: v.timezone }),
                    })}
                  </span>
                </span>
                <StatusBadge tone={TONE[v.status] ?? "neutral"} label={t.has(`viewing.status.${v.status}`) ? t(`viewing.status.${v.status}`) : v.status} />
                <ChevronRight aria-hidden className="size-4 shrink-0 text-muted rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/** `user`: the person's own enquiries. `responder`: enquiries on their own listings, hidden when there are none. */
function Enquiries({ side }: { side: ThreadSide }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("consumer.client");
  const tt = useTranslations("consumer.thread");
  const locale = useLocale() as AppLocale;
  const [page, setPage] = useState(1);
  const list = useMyThreads(page, side);
  const owner = side === "responder";
  const rows = list.data?.results.filter((th) => isWebThread(th) && th.side === side) ?? [];
  // A buyer who owns no listing never sees the owner's section, not even while it loads.
  if (owner && (list.isPending || list.isError || (rows.length === 0 && page === 1))) return null;
  const titleId = `enquiries-${side}`;
  return (
    <section aria-labelledby={titleId} className="space-y-3">
      <div className="space-y-1">
        <h2 id={titleId} className="text-lg font-semibold text-default">
          {owner ? t("ownerEnquiries") : t("enquiries")}
        </h2>
        {owner && <p className="text-sm text-muted">{t("ownerEnquiriesHelp")}</p>}
      </div>
      {list.isPending ? (
        <SkeletonRows rows={3} />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={t("noEnquiries")} description={t("noEnquiriesBody")} />
      ) : (
        <>
          <Card>
            <ul className="divide-y divide-default">
              {rows.map((th) => (
                <li key={th.id}>
                  <Link
                    href={`/threads/${encodeURIComponent(th.id)}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        {th.unread && (
                          <span className="size-2 shrink-0 rounded-full bg-brand-solid">
                            <span className="sr-only">{t("unread")}</span>
                          </span>
                        )}
                        <bdi className={th.unread ? "truncate font-semibold text-default" : "truncate font-medium text-default"}>{th.subject || tt("untitled")}</bdi>
                      </span>
                      <span className="block truncate text-sm text-muted">
                        <bdi>{th.counterpart.name || (owner ? tt("ownerLister") : tt("lister"))}</bdi> · {formatRelative(th.last_message_at, { locale, timeZone })}
                      </span>
                    </span>
                    <StatusBadge tone={th.status === "open" ? "success" : "neutral"} label={tt(`status.${th.status === "open" ? "open" : "closed"}`)} />
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted rtl:rotate-180" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {(list.data.previous || list.data.next) && (
            <div className="flex justify-between gap-2">
              <Button variant="secondary" size="sm" disabled={!list.data.previous || list.isFetching} onClick={() => setPage((p) => p - 1)}>
                {t("newer")}
              </Button>
              <Button variant="secondary" size="sm" disabled={!list.data.next || list.isFetching} onClick={() => setPage((p) => p + 1)}>
                {t("older")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
