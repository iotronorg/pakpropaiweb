"use client";

/**
 * SCR-PUB-015 the consumer's enquiry thread: messages with the lister (oldest first, "show earlier"),
 * photos, safety warnings on the other side's messages, contact sharing (both must share before
 * phone numbers and photos show), report, block / unblock, close. No socket for consumers: the page
 * looks for replies every 30 s while open and marks the thread read when something new arrives.
 * A private owner answering an enquiry on their listing gets the same page from the other side (KI-FE-179).
 */
import { MoreHorizontal, Phone, Send, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, IconButton } from "@/components/ui/Surface";
import { ownMessage } from "@/lib/api/errors";
import { formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { ConsumerFrame } from "./ConsumerFrame";
import { PhotoButton, PhotoChips, ThreadPhoto, usePhotoDraft } from "./ThreadPhotos";
import { ThreadReportDialog, threadSendError } from "./ThreadReport";
import {
  MAX_MESSAGE,
  PAGE,
  PHOTO_ONLY,
  newIdempotencyKey,
  readRequirement,
  useBlock,
  useCloseThread,
  useMarkRead,
  useSendMessage,
  useSharing,
  useThreadMessages,
  isOwnerSide,
  type Thread,
  type ThreadMessage,
} from "./thread-api";

/** Wording that differs when a private owner answers an enquiry on their listing (KI-FE-179). */
type SideKey =
  | "eyebrow" | "lister" | "them" | "blockedTitle" | "blockedBody" | "closedBody"
  | "sharing.mine" | "sharing.none" | "sharing.consent" | "report.body"
  | "block.action" | "block.title" | "block.body" | "block.done" | "block.undoTitle" | "block.undoBody" | "block.undone";

function useSideText(th: Pick<Thread, "side">) {
  const t = useTranslations("consumer");
  const owner = isOwnerSide(th);
  return (key: SideKey) => (owner ? t(`ownerThread.${key}`) : t(`thread.${key}`));
}

export function ThreadPage({ thread: th }: { thread: Thread }) {
  const t = useTranslations("consumer");
  const [count, setCount] = useState(PAGE);
  const messages = useThreadMessages(th.id, count);
  const markRead = useMarkRead(th.id);
  const say = useSideText(th);
  const [notice, setNotice] = useState<string | null>(null);

  // Something new from the lister: mark it read (once per new state).
  const { mutate: read } = markRead;
  useEffect(() => {
    if (th.unread) read();
  }, [th.unread, th.last_message_at, read]);

  const open = th.status === "open";
  const who = th.counterpart.name || say("lister");
  const requirement = readRequirement(th.requirement);

  return (
    <ConsumerFrame>
      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-sm text-muted">{say("eyebrow")}</p>
            <h1 className="text-2xl font-semibold text-default">
              <bdi>{th.subject || t("thread.untitled")}</bdi>
            </h1>
          </div>
          <ThreadMenu thread={th} onNotice={setNotice} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge tone={open ? "success" : "neutral"} label={t(`thread.status.${open ? "open" : "closed"}`)} />
          <span>
            {t("thread.with")} <bdi className="font-medium text-default">{who}</bdi>
          </span>
          {th.listing && (
            <Link href={`/listings/${encodeURIComponent(th.listing)}`} className="text-[var(--ds-brand-fg)] underline">
              {t("thread.seeListing")}
            </Link>
          )}
        </div>
        {requirement && (
          <p className="text-sm text-muted">
            {[requirement.intent && (t.has(`thread.intent.${requirement.intent}`) ? t(`thread.intent.${requirement.intent}` as "thread.intent.buy") : requirement.intent), requirement.city]
              .filter(Boolean)
              .join(" · ")}
            {requirement.details && (
              <>
                {" — "}
                <bdi>{requirement.details}</bdi>
              </>
            )}
          </p>
        )}
      </header>

      {notice && (
        <div role="status">
          <Alert tone="success" title={notice} />
        </div>
      )}

      <SharingCard thread={th} />

      <section aria-labelledby="messages-title" className="space-y-3">
        <h2 id="messages-title" className="sr-only">
          {t("thread.messages")}
        </h2>
        {messages.isPending ? (
          <SkeletonRows rows={4} />
        ) : messages.isError ? (
          <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />
        ) : (
          <>
            {messages.data.more && (
              <div className="text-center">
                <Button variant="ghost" size="sm" loading={messages.isFetching} onClick={() => setCount((c) => c + PAGE)}>
                  {t("thread.earlier")}
                </Button>
              </div>
            )}
            <MessageList thread={th} messages={messages.data.messages} />
          </>
        )}
      </section>

      {th.blocked ? (
        <Alert tone="info" title={say("blockedTitle")}>
          {say("blockedBody")}
        </Alert>
      ) : open ? (
        <Composer thread={th} />
      ) : (
        <Alert tone="info" title={t("thread.closedTitle")}>
          {say("closedBody")}
        </Alert>
      )}
    </ConsumerFrame>
  );
}

/* ── Messages ─────────────────────────────────────────────────────────────── */

function MessageList({ thread, messages }: { thread: Thread; messages: ThreadMessage[] }) {
  const t = useTranslations("consumer");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  if (messages.length === 0) return <p className="py-6 text-center text-sm text-muted">{t("thread.noMessages")}</p>;
  const days = messages.map((m) => formatDayLong(m.created_at, { locale, timeZone }));
  return (
    <div role="log" aria-label={t("thread.messages")}>
      <ol className="space-y-2">
      {messages.map((m, i) => {
        const d = days[i];
        const showDay = i === 0 || d !== days[i - 1];
        return (
          <li key={m.id}>
            {showDay && <p className="my-3 text-center text-xs font-medium text-muted">{d}</p>}
            <Bubble thread={thread} m={m} time={formatTime(m.created_at, { locale, timeZone })} />
          </li>
        );
      })}
      </ol>
    </div>
  );
}

function Bubble({ thread, m, time }: { thread: Thread; m: ThreadMessage; time: string }) {
  const t = useTranslations("consumer");
  const say = useSideText(thread);
  const threadId = thread.id;
  const mine = m.side === thread.side;
  const photoOnly = m.body === PHOTO_ONLY;
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[85%] rounded-card border px-3 py-2 text-sm", mine ? "border-transparent bg-brand-subtle" : "border-default bg-surface")}>
        <span className="sr-only">{mine ? t("thread.you") : say("them")}: </span>
        {m.warnings.length > 0 && (
          <div className="mb-2 rounded-control border border-warning-border bg-warning-subtle px-2 py-1.5 text-xs text-warning-fg">
            <p className="flex items-center gap-1 font-medium">
              <ShieldAlert aria-hidden className="size-3.5 shrink-0" />
              {t("thread.careful")}
            </p>
            <ul className="mt-1 list-disc space-y-0.5 ps-5">
              {m.warnings.map((w) => (
                <li key={w}>{t.has(`thread.warning.${w}`) ? t(`thread.warning.${w}` as "thread.warning.external_link") : w}</li>
              ))}
            </ul>
          </div>
        )}
        {m.attachments.length > 0 && (
          <div className="mb-1 flex flex-wrap gap-2">
            {m.attachments.map((a) => (
              <ThreadPhoto key={a.id} threadId={threadId} attachmentId={a.id} />
            ))}
          </div>
        )}
        {photoOnly && m.attachments.length === 0 && <p className="text-muted">{t("thread.photo.hidden")}</p>}
        {!photoOnly && m.body && (
          <p className="whitespace-pre-line break-words text-default" dir="auto">
            {m.body}
          </p>
        )}
        <p className="mt-1 text-end text-[11px] text-muted">
          <time dateTime={m.created_at}>{time}</time>
        </p>
      </div>
    </div>
  );
}

/* ── Composer ─────────────────────────────────────────────────────────────── */

function Composer({ thread: th }: { thread: Thread }) {
  const t = useTranslations("consumer");
  const send = useSendMessage(th.id);
  const [body, setBody] = useState("");
  const photos = usePhotoDraft();
  const { files } = photos;
  const key = useRef(newIdempotencyKey());
  const text = body.trim();
  const canSend = (text.length > 0 || files.length > 0) && text.length <= MAX_MESSAGE;

  function submit() {
    if (!canSend || send.isPending) return;
    send.mutate(
      { body: text, files, key: key.current },
      {
        onSuccess: () => {
          setBody("");
          photos.clear();
          key.current = newIdempotencyKey();
        },
      },
    );
  }

  const failure = send.isError ? threadSendError(t, send.error) : null;

  return (
    <Card className="p-3">
      <form
        noValidate
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field name="message" label={t("thread.write")} hideLabel helper={text.length > MAX_MESSAGE - 200 ? t("thread.count", { n: text.length, max: MAX_MESSAGE }) : undefined}>
          <Textarea
            value={body}
            rows={3}
            dir="auto"
            placeholder={t("thread.placeholder")}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
          />
        </Field>
        <PhotoChips draft={photos} />
        <div aria-live="polite">
          {failure && <Alert tone="danger" title={failure} />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PhotoButton draft={photos} allowed={th.contacts_shared} />
          <Button type="submit" loading={send.isPending} disabled={!canSend} icon={<Send aria-hidden className="size-4" />}>
            {t("thread.send")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ── Contact sharing ──────────────────────────────────────────────────────── */

function SharingCard({ thread: th }: { thread: Thread }) {
  const t = useTranslations("consumer");
  const sharing = useSharing(th.id);
  const say = useSideText(th);
  const phone = th.contacts_shared ? th.counterpart.phone : null;
  const digits = phone?.replace(/\D/g, "") ?? "";
  const state = th.contacts_shared ? "both" : th.sharing ? "mine" : "none";
  return (
    <Card className="space-y-3 p-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-default">{t("thread.sharing.title")}</h2>
        <p className="text-sm text-muted">{state === "both" ? t("thread.sharing.both") : say(`sharing.${state}`)}</p>
      </div>
      {phone && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Phone aria-hidden className="size-4 text-muted" />
          <bdi dir="ltr" className="font-medium text-default">
            {phone}
          </bdi>
          <a href={`tel:${digits ? `+${digits}` : ""}`} className={buttonClasses("secondary", "sm")}>
            {t("thread.sharing.call")}
          </a>
          {digits && (
            <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "sm")}>
              {t("thread.sharing.whatsapp")}
            </a>
          )}
        </div>
      )}
      {!th.blocked && (
        <div className="space-y-2">
          {!th.sharing && <p className="text-xs text-subtle">{say("sharing.consent")}</p>}
          <Button variant="secondary" size="sm" loading={sharing.isPending} onClick={() => sharing.mutate(!th.sharing)}>
            {th.sharing ? t("thread.sharing.stop") : t("thread.sharing.start")}
          </Button>
          {sharing.isError && <Alert tone="danger" title={ownMessage(sharing.error) ?? t("thread.sendError.other")} />}
        </div>
      )}
    </Card>
  );
}

/* ── Report, block, close ─────────────────────────────────────────────────── */

function ThreadMenu({ thread: th, onNotice }: { thread: Thread; onNotice: (text: string) => void }) {
  const t = useTranslations("consumer");
  const block = useBlock(th.id);
  const close = useCloseThread(th.id);
  const say = useSideText(th);
  const [dialog, setDialog] = useState<"report" | "block" | "unblock" | "close" | null>(null);
  const canBlock = th.kind !== "platform";
  const shut = (o: boolean) => !o && setDialog(null);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label={t("thread.more")}>
            <MoreHorizontal aria-hidden className="size-5" />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog("report")}>{t("thread.report.action")}</DropdownMenuItem>
          {canBlock && (
            <DropdownMenuItem onSelect={() => setDialog(th.blocked ? "unblock" : "block")} destructive={!th.blocked}>
              {th.blocked ? t("thread.block.undo") : say("block.action")}
            </DropdownMenuItem>
          )}
          {th.status === "open" && <DropdownMenuItem onSelect={() => setDialog("close")}>{t("thread.close.action")}</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>

      <ThreadReportDialog threadId={th.id} body={say("report.body")} open={dialog === "report"} onOpenChange={shut} onDone={() => onNotice(t("thread.report.sent"))} />
      <ConfirmDialog
        open={dialog === "block"}
        onOpenChange={shut}
        destructive
        title={say("block.title")}
        description={say("block.body")}
        confirmLabel={t("thread.block.confirm")}
        cancelLabel={t("thread.keep")}
        onConfirm={async () => {
          await block.mutateAsync(true);
          onNotice(say("block.done"));
        }}
      />
      <ConfirmDialog
        open={dialog === "unblock"}
        onOpenChange={shut}
        title={say("block.undoTitle")}
        description={say("block.undoBody")}
        confirmLabel={t("thread.block.undo")}
        cancelLabel={t("thread.keep")}
        onConfirm={async () => {
          await block.mutateAsync(false);
          onNotice(say("block.undone"));
        }}
      />
      <ConfirmDialog
        open={dialog === "close"}
        onOpenChange={shut}
        title={t("thread.close.title")}
        description={t("thread.close.body")}
        confirmLabel={t("thread.close.confirm")}
        cancelLabel={t("thread.keep")}
        onConfirm={async () => {
          await close.mutateAsync();
          onNotice(t("thread.close.done"));
        }}
      />
    </>
  );
}
