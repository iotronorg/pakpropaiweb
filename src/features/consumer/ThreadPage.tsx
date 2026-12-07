"use client";

/**
 * SCR-PUB-015 the consumer's enquiry thread: messages with the lister (oldest first, "show earlier"),
 * photos, safety warnings on the other side's messages, contact sharing (both must share before
 * phone numbers and photos show), report, block / unblock, close. No socket for consumers: the page
 * looks for replies every 30 s while open and marks the thread read when something new arrives.
 */
import { ImagePlus, Lock, MoreHorizontal, Phone, Send, ShieldAlert, X } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, IconButton } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { ConsumerFrame } from "./ConsumerFrame";
import {
  MAX_MESSAGE,
  MAX_PHOTOS,
  MAX_REPORT,
  PAGE,
  PHOTO_ONLY,
  PHOTO_TYPES,
  REPORT_CATEGORIES,
  fetchAttachment,
  newIdempotencyKey,
  photoProblem,
  readRequirement,
  useBlock,
  useCloseThread,
  useMarkRead,
  useReport,
  useSendMessage,
  useSharing,
  useThreadMessages,
  type Thread,
  type ThreadMessage,
} from "./thread-api";

type T = ReturnType<typeof useTranslations<"consumer">>;

export function ThreadPage({ thread: th }: { thread: Thread }) {
  const t = useTranslations("consumer");
  const [count, setCount] = useState(PAGE);
  const messages = useThreadMessages(th.id, count);
  const markRead = useMarkRead(th.id);
  const [notice, setNotice] = useState<string | null>(null);

  // Something new from the lister: mark it read (once per new state).
  const { mutate: read } = markRead;
  useEffect(() => {
    if (th.unread) read();
  }, [th.unread, th.last_message_at, read]);

  const open = th.status === "open";
  const who = th.counterpart.name || t("thread.lister");
  const requirement = readRequirement(th.requirement);

  return (
    <ConsumerFrame>
      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-sm text-muted">{t("thread.eyebrow")}</p>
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
        <Alert tone="info" title={t("thread.blockedTitle")}>
          {t("thread.blockedBody")}
        </Alert>
      ) : open ? (
        <Composer thread={th} />
      ) : (
        <Alert tone="info" title={t("thread.closedTitle")}>
          {t("thread.closedBody")}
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
            <Bubble threadId={thread.id} m={m} time={formatTime(m.created_at, { locale, timeZone })} />
          </li>
        );
      })}
      </ol>
    </div>
  );
}

function Bubble({ threadId, m, time }: { threadId: string; m: ThreadMessage; time: string }) {
  const t = useTranslations("consumer");
  const mine = m.side === "user";
  const photoOnly = m.body === PHOTO_ONLY && m.attachments.length > 0;
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[85%] rounded-card border px-3 py-2 text-sm", mine ? "border-transparent bg-brand-subtle" : "border-default bg-surface")}>
        <span className="sr-only">{mine ? t("thread.you") : t("thread.them")}: </span>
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
              <Photo key={a.id} threadId={threadId} attachmentId={a.id} />
            ))}
          </div>
        )}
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

/** A photo in the thread: an authenticated read, shown from memory (a blob address). */
function Photo({ threadId, attachmentId }: { threadId: string; attachmentId: string }) {
  const t = useTranslations("consumer");
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const ctl = new AbortController();
    let made: string | null = null;
    fetchAttachment(threadId, attachmentId, ctl.signal)
      .then((blob) => {
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => {
        if (!ctl.signal.aborted) setFailed(true);
      });
    return () => {
      ctl.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [threadId, attachmentId]);
  if (failed) return <span className="text-xs text-muted">{t("thread.photoFailed")}</span>;
  if (!url) return <span aria-hidden className="block size-32 animate-pulse rounded-control bg-subtle motion-reduce:animate-none" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element -- a blob address from an authenticated read */}
      <img src={url} alt={t("thread.photoAlt")} className="max-h-60 max-w-full rounded-control border border-default object-contain" />
    </a>
  );
}

/* ── Composer ─────────────────────────────────────────────────────────────── */

function Composer({ thread: th }: { thread: Thread }) {
  const t = useTranslations("consumer");
  const send = useSendMessage(th.id);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const key = useRef(newIdempotencyKey());
  const picker = useRef<HTMLInputElement>(null);
  const text = body.trim();
  const canSend = (text.length > 0 || files.length > 0) && text.length <= MAX_MESSAGE;

  function add(list: FileList | null) {
    setProblem(null);
    const picked = Array.from(list ?? []);
    const bad = picked.map(photoProblem).find(Boolean);
    if (bad) return setProblem(t(`thread.photo.${bad}`));
    const next = [...files, ...picked];
    if (next.length > MAX_PHOTOS) return setProblem(t("thread.photo.tooMany", { max: MAX_PHOTOS }));
    setFiles(next);
  }

  function submit() {
    if (!canSend || send.isPending) return;
    send.mutate(
      { body: text, files, key: key.current },
      {
        onSuccess: () => {
          setBody("");
          setFiles([]);
          key.current = newIdempotencyKey();
        },
      },
    );
  }

  const err = send.isError ? toApiError(send.error) : null;
  const code = err?.code.replace(/^enquiry\./, "");
  const failure = err ? (code && t.has(`thread.sendError.${code}`) ? t(`thread.sendError.${code}` as "thread.sendError.closed") : ownMessage(send.error) ?? t("thread.sendError.other")) : null;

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
        {files.length > 0 && (
          <ul aria-label={t("thread.photo.chosen")} className="flex flex-wrap gap-2">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded-badge border border-default bg-subtle px-2 py-1 text-xs">
                <bdi className="max-w-40 truncate">{f.name}</bdi>
                <IconButton aria-label={t("thread.photo.remove", { name: f.name })} size="sm" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                  <X aria-hidden className="size-3.5" />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <div aria-live="polite">
          {problem && <Alert tone="warning" title={problem} />}
          {failure && <Alert tone="danger" title={failure} />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {th.contacts_shared ? (
            <>
              <input
                ref={picker}
                type="file"
                accept={PHOTO_TYPES.join(",")}
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
              <Button type="button" variant="ghost" size="sm" disabled={files.length >= MAX_PHOTOS} icon={<ImagePlus aria-hidden className="size-4" />} onClick={() => picker.current?.click()}>
                {t("thread.photo.add")}
              </Button>
            </>
          ) : (
            <p className="flex items-center gap-1 text-xs text-muted">
              <Lock aria-hidden className="size-3.5" />
              {t("thread.photo.afterSharing")}
            </p>
          )}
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
  const phone = th.contacts_shared ? th.counterpart.phone : null;
  const digits = phone?.replace(/\D/g, "") ?? "";
  const state = th.contacts_shared ? "both" : th.sharing ? "mine" : "none";
  return (
    <Card className="space-y-3 p-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-default">{t("thread.sharing.title")}</h2>
        <p className="text-sm text-muted">{t(`thread.sharing.${state}`)}</p>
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
          {!th.sharing && <p className="text-xs text-subtle">{t("thread.sharing.consent")}</p>}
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
              {th.blocked ? t("thread.block.undo") : t("thread.block.action")}
            </DropdownMenuItem>
          )}
          {th.status === "open" && <DropdownMenuItem onSelect={() => setDialog("close")}>{t("thread.close.action")}</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>

      <ReportDialog thread={th} open={dialog === "report"} onOpenChange={shut} onDone={() => onNotice(t("thread.report.sent"))} />
      <ConfirmDialog
        open={dialog === "block"}
        onOpenChange={shut}
        destructive
        title={t("thread.block.title")}
        description={t("thread.block.body")}
        confirmLabel={t("thread.block.confirm")}
        cancelLabel={t("thread.keep")}
        onConfirm={async () => {
          await block.mutateAsync(true);
          onNotice(t("thread.block.done"));
        }}
      />
      <ConfirmDialog
        open={dialog === "unblock"}
        onOpenChange={shut}
        title={t("thread.block.undoTitle")}
        description={t("thread.block.undoBody")}
        confirmLabel={t("thread.block.undo")}
        cancelLabel={t("thread.keep")}
        onConfirm={async () => {
          await block.mutateAsync(false);
          onNotice(t("thread.block.undone"));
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

function ReportDialog({ thread: th, open, onOpenChange, onDone }: { thread: Thread; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const t = useTranslations("consumer");
  const report = useReport(th.id);
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const reset = () => {
    setCategory("");
    setText("");
    setTried(false);
    report.reset();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent
        title={t("thread.report.title")}
        description={t("thread.report.body")}
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              {t("thread.keep")}
            </Button>
            <Button
              variant="danger"
              loading={report.isPending}
              onClick={() => {
                setTried(true);
                if (!category) return;
                report.mutate(
                  { category: category as (typeof REPORT_CATEGORIES)[number], text: text.trim() },
                  {
                    onSuccess: () => {
                      reset();
                      onOpenChange(false);
                      onDone();
                    },
                  },
                );
              }}
            >
              {t("thread.report.send")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("thread.report.category")} required error={tried && !category ? t("thread.report.categoryRequired") : undefined}>
            <Select
              value={category}
              onValueChange={setCategory}
              placeholder={t("thread.report.choose")}
              options={REPORT_CATEGORIES.map((c) => ({ value: c, label: t(`thread.report.categories.${c}`) }))}
            />
          </Field>
          <Field name="report-text" label={t("thread.report.details")} helper={t("thread.count", { n: text.length, max: MAX_REPORT })}>
            <Textarea value={text} maxLength={MAX_REPORT} onChange={(e) => setText(e.target.value)} />
          </Field>
          {report.isError && <Alert tone="danger" title={reportError(t, report.error)} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function reportError(t: T, error: unknown): string {
  return toApiError(error).kind === "throttled" ? t("thread.report.limit") : ownMessage(error) ?? t("thread.sendError.other");
}
