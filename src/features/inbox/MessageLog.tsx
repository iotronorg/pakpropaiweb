"use client";

/**
 * Message log and bubbles shared by the Inbox (FE-WA-001) and the lead
 * detail's Conversation tab: oldest first, day separators in the viewer's
 * zone, "Show earlier messages" for older pages, newest kept in view.
 */
import { AlertCircle, Bot, Check, CheckCheck, Clock, Image as ImageIcon, ShieldAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { ThreadPhoto } from "@/features/consumer/ThreadPhotos";
import { PHOTO_ONLY } from "@/features/consumer/thread-api";
import { dayKey, formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import type { Message, ThreadMessage } from "./api";

export function MessageLog<M extends { id: string | number; created_at: string }>({
  loading,
  error,
  onRetry,
  messages,
  older,
  render,
  className,
}: {
  loading: boolean;
  error: unknown;
  onRetry: () => unknown;
  messages: M[];
  older: { loading: boolean; load: () => unknown } | null;
  render: (m: M) => React.ReactNode;
  className?: string;
}) {
  const t = useTranslations("inbox");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const end = useRef<HTMLDivElement>(null);
  const newest = messages[messages.length - 1]?.id;
  // Keep the newest message in view when it changes (not when older ones load).
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [newest]);

  if (loading) return <div className="flex-1 p-4"><SkeletonRows rows={5} /></div>;
  if (error) return <div className="flex-1 p-4"><ErrorState error={error} onRetry={onRetry} /></div>;
  if (messages.length === 0) return <p className="m-auto p-6 text-sm text-muted">{t("noMessages")}</p>;

  return (
    <div
      // UX-AUD-089: focusable so a keyboard can scroll the messages (they rarely contain a link to stop on).
      tabIndex={0}
      className={cn("min-h-0 flex-1 overflow-y-auto px-3 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:px-6", className)}
      role="log"
      aria-label={t("conversationLabel")}
      aria-live="polite"
    >
      {older && (
        <div className="mb-3 text-center">
          <Button variant="ghost" size="sm" loading={older.loading} onClick={() => older.load()}>
            {t("loadEarlier")}
          </Button>
        </div>
      )}
      <ol className="space-y-2">
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const sep = !prev || dayKey(prev.created_at, timeZone) !== dayKey(m.created_at, timeZone);
          return (
            <li key={m.id}>
              {sep && (
                <p className="my-3 text-center text-xs font-medium text-muted">{formatDayLong(m.created_at, { locale, timeZone })}</p>
              )}
              {render(m)}
            </li>
          );
        })}
      </ol>
      <div ref={end} />
    </div>
  );
}

function BubbleFrame({ mine, ai, children, meta }: { mine: boolean; ai?: boolean; children: React.ReactNode; meta: React.ReactNode }) {
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-card border px-3 py-2 text-sm md:max-w-[70%]",
          mine ? (ai ? "border-ai-border bg-surface" : "border-transparent bg-brand-subtle") : "border-default bg-surface",
        )}
      >
        {children}
        <p className="mt-1 text-end text-[11px] text-muted">{meta}</p>
      </div>
    </div>
  );
}

const DELIVERY = { queued: Clock, sent: Check, delivered: CheckCheck, read: CheckCheck, failed: AlertCircle } as const;

/** Where our WhatsApp message got to, in words as well as an icon. */
function Delivery({ status }: { status: Message["delivery_status"] }) {
  const t = useTranslations("inbox.delivery");
  if (!status || !(status in DELIVERY)) return null;
  const Icon = DELIVERY[status];
  return (
    <span className={cn("ms-1 inline-flex items-center gap-1", status === "failed" && "font-medium text-danger-fg", status === "read" && "text-brand-fg")}>
      · <Icon aria-hidden className="size-3" />
      {t(status)}
    </span>
  );
}

/** A CRM / WhatsApp message (`leads/contacts/{id}/messages/`, `leads/{id}/messages/`). */
export function Bubble({ m }: { m: Message }) {
  const t = useTranslations("inbox");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const mine = m.author !== "person";
  const template = m.msg_type === "template" && m.body?.startsWith("[template] ") ? m.body.slice("[template] ".length) : null;
  const who = m.author === "automated" ? t("assistant") : m.author === "team" ? m.sender_name || t("team") : null;
  return (
    <BubbleFrame
      mine={mine}
      ai={m.author === "automated"}
      meta={
        <>
          {who && (
            <span className="me-1 inline-flex items-center gap-1">
              {m.author === "automated" && <Bot aria-hidden className="size-3" />}
              <bdi>{who}</bdi> ·
            </span>
          )}
          {m.channel !== "whatsapp" && `${t.has(`channels.${m.channel}`) ? t(`channels.${m.channel}` as "channels.web") : m.channel} · `}
          <time dateTime={m.created_at}>{formatTime(m.created_at, { locale, timeZone })}</time>
          <Delivery status={m.delivery_status} />
        </>
      }
    >
      {m.has_media && (
        <p className="mb-1 inline-flex items-center gap-1 text-xs text-muted">
          <ImageIcon aria-hidden className="size-3.5" />
          {t("media")}
        </p>
      )}
      {template ? (
        // The backend logs the template's name and values, not its text.
        <>
          <p className="text-xs text-muted">{t("templateMessage")}</p>
          <p className="break-words text-default" dir="auto">{template}</p>
        </>
      ) : (
        m.body && <p className="whitespace-pre-line break-words text-default" dir="auto">{m.body}</p>
      )}
    </BubbleFrame>
  );
}

/** A listing-enquiry thread message (`threads/{id}/messages/`). */
export function ThreadBubble({ threadId, m }: { threadId: string; m: ThreadMessage }) {
  const t = useTranslations("inbox");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return (
    <BubbleFrame mine={m.side === "responder"} meta={<time dateTime={m.created_at}>{formatTime(m.created_at, { locale, timeZone })}</time>}>
      {m.warnings.length > 0 && (
        <p className="mb-1 flex items-center gap-1 text-xs font-medium text-[var(--ds-warning-fg)]">
          <ShieldAlert aria-hidden className="size-3.5" />
          {m.warnings.map((w) => (t.has(`warnings.${w}`) ? t(`warnings.${w}` as "warnings.external_link") : w)).join(" · ")}
        </p>
      )}
      {m.attachments.length > 0 && (
        <div className="mb-1 flex flex-wrap gap-2">
          {m.attachments.map((a) => (
            <ThreadPhoto key={a.id} threadId={threadId} attachmentId={a.id} />
          ))}
        </div>
      )}
      {m.body === PHOTO_ONLY
        ? m.attachments.length === 0 && <p className="text-muted">{t("thread.photoHidden")}</p>
        : m.body && <p className="whitespace-pre-line break-words text-default" dir="auto">{m.body}</p>}
    </BubbleFrame>
  );
}
