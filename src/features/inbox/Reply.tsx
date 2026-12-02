"use client";

/**
 * FE-WA-002 reply areas, shared by the Inbox and the lead's Conversation tab.
 *
 * WhatsAppReply: when the person has a WhatsApp chat with the organization's number, the
 * assistant answers it; a team member takes over first (spec J3), which pauses the assistant
 * until handed back. Free text only inside the 24 h window (templates: FBG-017). A send that
 * WhatsApp didn't accept is said so (FBG-060), never shown as sent.
 * ThreadReply: text replies to a listing enquiry; closed / blocked threads are read-only.
 */
import { Bot, Send, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/api/errors";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import type { Message, Thread } from "./api";
import {
  MAX_THREAD_TEXT,
  MAX_WHATSAPP_TEXT,
  newIdempotencyKey,
  useReleaseControl,
  useSendThreadMessage,
  useSendWhatsApp,
  useSuggestReplies,
  useTakeControl,
  whatsappWindow,
  type Control,
} from "./reply-api";

/* ── Composer ────────────────────────────────────────────────────────────── */

function Composer({
  label,
  placeholder,
  max,
  disabled,
  busy,
  value,
  onChange,
  onSend,
  before,
}: {
  label: string;
  placeholder: string;
  max: number;
  disabled: boolean;
  busy: boolean;
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  before?: ReactNode;
}) {
  const t = useTranslations("inbox.reply");
  const hintId = useId();
  const tooLong = value.length > max;
  const canSend = !disabled && !busy && value.trim().length > 0 && !tooLong;
  return (
    <form
      className="space-y-2 border-t border-default bg-surface px-3 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend();
      }}
    >
      {before}
      <div className="flex items-end gap-2">
        <Textarea
          aria-label={label}
          aria-describedby={hintId}
          placeholder={placeholder}
          rows={2}
          value={value}
          disabled={disabled}
          invalid={tooLong}
          dir="auto"
          className="min-h-[2.75rem] flex-1 resize-y"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter adds a line; Ctrl/⌘+Enter sends.
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
        />
        <Button type="submit" loading={busy} disabled={!canSend} aria-label={t("send")}>
          <Send aria-hidden className="size-4 rtl:-scale-x-100" />
          <span className="hidden sm:inline">{t("send")}</span>
        </Button>
      </div>
      <p id={hintId} className={cn("text-[11px]", tooLong ? "text-danger-fg" : "text-muted")}>
        {tooLong ? t("tooLong", { max }) : value.length > max * 0.8 ? t("remaining", { count: max - value.length }) : t("shortcut")}
      </p>
    </form>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="border-t border-default bg-surface px-4 py-3 text-xs text-muted">{children}</p>;
}

/** Re-renders every minute so the window estimate moves on while the page stays open. */
function useMinuteClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/* ── WhatsApp ───────────────────────────────────────────────────────────── */

export type ReplyLead = { id: string; wa_session_id?: string | null; contact_withheld: boolean };

export function WhatsAppReply({
  orgId,
  lead,
  messages,
  hasOlder,
  loading,
  leadPicker,
}: {
  orgId: string;
  lead: ReplyLead | undefined;
  /** The conversation, oldest first (for the 24 h window). */
  messages: Message[];
  hasOlder: boolean;
  loading: boolean;
  /** Shown above the composer when the person has several leads. */
  leadPicker?: ReactNode;
}) {
  const t = useTranslations("inbox.reply");
  const caps = useCapabilities();
  if (!caps.has("inbox.take_control")) return <Note>{t("readOnly")}</Note>;
  if (!lead || loading) return <Note>{t("loading")}</Note>;
  if (lead.contact_withheld) return <Note>{t("withheld")}</Note>;
  // Keyed by lead: control state and draft belong to one chat.
  return <WhatsAppReplyForm key={lead.id} orgId={orgId} lead={lead} messages={messages} hasOlder={hasOlder} leadPicker={leadPicker} />;
}

function WhatsAppReplyForm({
  orgId,
  lead,
  messages,
  hasOlder,
  leadPicker,
}: {
  orgId: string;
  lead: ReplyLead;
  messages: Message[];
  hasOlder: boolean;
  leadPicker?: ReactNode;
}) {
  const t = useTranslations("inbox.reply");
  const locale = useLocale() as AppLocale;
  const session = useSession().data;
  const toast = useToast();
  const now = useMinuteClock();
  const sessionId = lead.wa_session_id ?? null;
  const [control, setControl] = useState<Control>("unknown");
  const [text, setText] = useState("");
  const [undelivered, setUndelivered] = useState(false);
  const takeOver = useTakeControl(sessionId, session?.user.id);
  const handBack = useReleaseControl(sessionId);
  const send = useSendWhatsApp(orgId, lead.id);
  const suggest = useSuggestReplies(orgId, lead.id);
  const input = useRef<HTMLDivElement>(null);

  const win = whatsappWindow(messages, hasOlder, now);
  const closed = win.state === "closed";
  // With a WhatsApp chat the assistant may be answering: take over before writing (spec J3).
  const needsControl = sessionId != null && control !== "mine";
  const disabled = closed || needsControl;
  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });

  const onSend = () => {
    const body = text.trim();
    send.mutate(body, {
      onSuccess: (m) => {
        setText("");
        suggest.reset();
        // The backend records the message even when WhatsApp refused it (FBG-060).
        setUndelivered(!m.wa_message_id);
      },
      onError: fail,
    });
  };

  const controlBar = sessionId ? (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Bot aria-hidden className="size-4 shrink-0 text-muted" />
      <p className="min-w-0 flex-1 text-muted" role="status">
        {t(`control.${control}`)}
      </p>
      {control === "mine" ? (
        <Button
          variant="secondary"
          size="sm"
          loading={handBack.isPending}
          onClick={() => handBack.mutate(undefined, { onSuccess: setControl, onError: fail })}
        >
          {t("handBack")}
        </Button>
      ) : (
        <Button
          size="sm"
          loading={takeOver.isPending}
          onClick={() =>
            takeOver.mutate(undefined, {
              onSuccess: (c) => {
                setControl(c);
                if (c === "mine") input.current?.querySelector("textarea")?.focus();
              },
              onError: fail,
            })
          }
        >
          {control === "other" ? t("tryAgain") : t("takeOver")}
        </Button>
      )}
    </div>
  ) : null;

  const windowLine =
    win.state === "open" ? (
      <p className="text-[11px] text-muted">{t("windowOpen", { time: formatDateTime(win.closesAt, { locale, timeZone: session?.timeZone ?? undefined }) })}</p>
    ) : closed ? (
      <Alert tone="warning" title={t("windowClosed")}>
        {t("windowClosedBody")}
      </Alert>
    ) : null;

  const suggestions =
    // While loading, the button's spinner says so.
    !disabled && !suggest.isPending && (suggest.data || suggest.isError) ? (
      <div className="flex flex-wrap items-center gap-1.5" aria-label={t("suggestionsLabel")} role="group">
        {suggest.data && suggest.data.length > 0 ? (
          suggest.data.map((s) => (
            <button
              key={s}
              type="button"
              dir="auto"
              onClick={() => {
                setText(s);
                input.current?.querySelector("textarea")?.focus();
              }}
              className="max-w-full truncate rounded-full border border-ai-border bg-surface px-2.5 py-1 text-start text-xs text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus"
            >
              {s}
            </button>
          ))
        ) : (
          <span className="text-xs text-muted">{t("noSuggestions")}</span>
        )}
      </div>
    ) : null;

  return (
    <div ref={input}>
      <Composer
        label={t("whatsappLabel")}
        placeholder={closed ? t("placeholderClosed") : needsControl ? t("placeholderTakeOver") : t("placeholder")}
        max={MAX_WHATSAPP_TEXT}
        disabled={disabled}
        busy={send.isPending}
        value={text}
        onChange={(v) => {
          setText(v);
          if (undelivered) setUndelivered(false);
        }}
        onSend={onSend}
        before={
          <>
            {leadPicker}
            {controlBar}
            {windowLine}
            {undelivered && (
              <Alert tone="warning" title={t("undelivered")}>
                {t("undeliveredBody")}
              </Alert>
            )}
            {suggestions}
            {!disabled && (
              <div>
                <Button variant="ghost" size="sm" loading={suggest.isPending} onClick={() => suggest.mutate()}>
                  <Sparkles aria-hidden className="size-4" />
                  {suggest.data ? t("suggestAgain") : t("suggest")}
                </Button>
              </div>
            )}
          </>
        }
      />
    </div>
  );
}

/* ── Enquiry threads ─────────────────────────────────────────────────────── */

export function ThreadReply({ orgId, thread }: { orgId: string; thread: Thread | undefined }) {
  const t = useTranslations("inbox.reply");
  if (!thread) return <Note>{t("loading")}</Note>;
  if (thread.blocked) return <Note>{t("blocked")}</Note>;
  if (thread.status !== "open") return <Note>{t("closedThread")}</Note>;
  return <ThreadReplyForm key={thread.id} orgId={orgId} threadId={thread.id} />;
}

function ThreadReplyForm({ orgId, threadId }: { orgId: string; threadId: string }) {
  const t = useTranslations("inbox.reply");
  const toast = useToast();
  const send = useSendThreadMessage(orgId, threadId);
  const [text, setText] = useState("");
  // Same key for retries of one message; a new one after it went through.
  const key = useRef<string | null>(null);
  return (
    <Composer
      label={t("enquiryLabel")}
      placeholder={t("placeholderEnquiry")}
      max={MAX_THREAD_TEXT}
      disabled={false}
      busy={send.isPending}
      value={text}
      onChange={(v) => {
        setText(v);
        key.current = null;
      }}
      onSend={() => {
        key.current ??= newIdempotencyKey();
        send.mutate(
          { body: text.trim(), key: key.current },
          {
            onSuccess: () => {
              setText("");
              key.current = null;
            },
            onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
          },
        );
      }}
    />
  );
}
