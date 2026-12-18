"use client";

/**
 * FE-WA-002 reply areas, shared by the Inbox and the lead's Conversation tab.
 *
 * WhatsAppReply: when the person has a WhatsApp chat with the organization's number, the
 * assistant answers it; a team member takes over first (spec J3), which pauses the assistant
 * until handed back. Who controls the chat, a hand-off request, the 24 h window and opt-out come from
 * the lead's `conversation` (FBG-016). Free text only inside the window (templates outside it: TemplateDialog, FE-WA-003). A send
 * WhatsApp refused (502) or the backend refused (409) keeps the draft and says why.
 * ThreadReply: replies to a listing enquiry, with photos while both sides share contact details (FE-WA-005); closed / blocked threads are read-only.
 */
import { Bot, Radio, Send, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { PhotoButton, PhotoChips, usePhotoDraft } from "@/features/consumer/ThreadPhotos";
import { threadSendError } from "@/features/consumer/ThreadReport";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { orgKey } from "@/lib/api/query-keys";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { realtimeEnabled } from "@/lib/realtime/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import type { Message, Thread } from "./api";
import {
  MAX_THREAD_TEXT,
  MAX_WHATSAPP_TEXT,
  newIdempotencyKey,
  stateControl,
  stateWindow,
  useRefreshConversation,
  useReleaseControl,
  useSendThreadMessage,
  useSendWhatsApp,
  useSuggestReplies,
  useKeepControl,
  useTakeControl,
  whatsappWindow,
  type Control,
  type ConversationState,
} from "./reply-api";
import { CopilotPanel } from "./CopilotPanel";
import { ListingButton } from "./ListingDialog";
import { TemplateButton } from "./TemplateDialog";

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
  attached = false,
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
  /** Photos are chosen: the text may be empty. */
  attached?: boolean;
}) {
  const t = useTranslations("inbox.reply");
  const hintId = useId();
  const tooLong = value.length > max;
  const canSend = !disabled && !busy && (attached || value.trim().length > 0) && !tooLong;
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
        {tooLong ? t("tooLong", { max }) : value.length > max * 0.8 ? t("remaining", { count: max - value.length }) : (
          // UX-AUD-099: a touch keyboard has no Ctrl or ⌘; the hint is only for a mouse and keyboard.
          <span className="pointer-coarse:hidden">{t("shortcut")}</span>
        )}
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

export type ReplyLead = {
  id: string;
  wa_session_id?: string | null;
  contact_withheld: boolean;
  /** FBG-016 state from `GET leads/{id}/`; undefined on a backend that doesn't ship it. */
  conversation?: ConversationState | null;
};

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
  /** The conversation, oldest first (the window estimate when the lead has no `conversation`). */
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
  const c = lead.conversation;
  const stop = c === null ? t("noChat") : c?.opted_out ? t("optedOut") : c?.controller === "blocked" ? t("blockedChat") : null;
  if (stop) return <>{leadPicker && <div className="border-t border-default bg-surface px-3 pt-3">{leadPicker}</div>}<Note>{stop}</Note>{c === null && <div className="bg-surface px-4 pb-3"><TemplateButton key={lead.id} orgId={orgId} leadId={lead.id} /></div>}</>;
  // Keyed by lead: control state, draft and message key belong to one chat.
  return <WhatsAppReplyForm key={lead.id} orgId={orgId} lead={lead} messages={messages} hasOlder={hasOlder} leadPicker={leadPicker} />;
}

/**
 * Who controls the chat: the server's word, with what this page just did until the server answers. Once the
 * server reports a new state, it wins (UX-J7: what this page did must not come back when the server returns to
 * the state it was in then, e.g. the assistant taking back a chat this page had taken over).
 * `label`: "Handed back" while the assistant answers after this page handed the chat back.
 * `lost`: the chat left this person without them handing it back (the assistant took it back after they
 * stopped working in it, or a manager took over), until they act again.
 */
function useControlState(server: Control) {
  const [mine, setMine] = useState<{ control: Control; base: Control } | null>(null);
  const [seen, setSeen] = useState(server);
  const [handedBack, setHandedBack] = useState(false);
  const [lost, setLost] = useState(false);
  if (server !== seen) {
    setSeen(server);
    if (mine && server !== mine.base) setMine(null);
    if (server !== "ai") setHandedBack(false);
    setLost(seen === "mine" && server !== "mine" && !handedBack);
  }
  const control = mine && mine.base === server ? mine.control : server;
  const label: Control = control === "ai" && !handedBack ? "unknown" : control;
  const set = (next: Control) => {
    setMine({ control: next, base: server });
    setHandedBack(next === "ai");
    setLost(false);
  };
  return [control, set, label, lost && control !== "mine"] as const;
}

/** A send refused by the backend, in the person's terms (FBG-060). */
function sendProblem(e: unknown): "windowClosed" | "optedOut" | "sendFailed" | null {
  const err = toApiError(e);
  if (err.code === "whatsapp.window_closed" || err.code === "whatsapp.no_phone") return "windowClosed";
  if (err.code === "whatsapp.opted_out") return "optedOut";
  if (err.code === "whatsapp.send_failed" || err.status === 502) return "sendFailed";
  return null;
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
  const errorMessage = useErrorMessage();
  const t = useTranslations("inbox.reply");
  const locale = useLocale() as AppLocale;
  const session = useSession().data;
  const toast = useToast();
  const now = useMinuteClock();
  const state = lead.conversation;
  const shipped = state !== undefined;
  const sessionId = state?.session_id ?? lead.wa_session_id ?? null;
  const [control, setControl, controlLabel, lost] = useControlState(shipped ? stateControl(state, session?.user.id) : "unknown");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<ReturnType<typeof sendProblem>>(null);
  // One Idempotency-Key per message: a retry of the same text can't send it twice.
  const key = useRef<string | null>(null);
  const takeOver = useTakeControl(sessionId, session?.user.id);
  // UX-AUD-017 (owner): managers may take the chat from the teammate handling it, after confirming.
  const canTakeFrom = useCapabilities().has("inbox.take_over_from_agent");
  const [confirmTake, setConfirmTake] = useState(false);
  const handBack = useReleaseControl(sessionId);
  useKeepControl(sessionId, control === "mine");
  // After taking over, the composer is enabled only on the next render: focus it then, not in the callback.
  const focusReply = useRef(false);
  useEffect(() => {
    if (control !== "mine" || !focusReply.current) return;
    focusReply.current = false;
    input.current?.querySelector("textarea")?.focus();
  }, [control]);
  const send = useSendWhatsApp(orgId, lead.id);
  const suggest = useSuggestReplies(orgId, lead.id);
  const [live, setLive] = useState(false);
  const liveId = useId();
  const refresh = useRefreshConversation(orgId, lead.id);
  const input = useRef<HTMLDivElement>(null);
  // A new message can open the window or change who answers: re-read the lead's state.
  const qc = useQueryClient();
  const lastId = messages.at(-1)?.id;
  const seen = useRef(lastId);
  useEffect(() => {
    if (lastId === seen.current) return;
    seen.current = lastId;
    void qc.invalidateQueries({ queryKey: orgKey(orgId, "leads", "detail", lead.id) });
  }, [lastId, qc, orgId, lead.id]);

  const win = shipped ? stateWindow(state ?? null, now) : whatsappWindow(messages, hasOlder, now);
  const closed = win.state === "closed" || problem === "windowClosed";
  // With a WhatsApp chat the assistant may be answering: take over before writing (spec J3).
  const needsControl = sessionId != null && control !== "mine";
  const disabled = closed || needsControl || problem === "optedOut";
  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });

  const onSend = () => {
    key.current ??= newIdempotencyKey();
    send.mutate(
      { body: text.trim(), key: key.current },
      {
        onSuccess: () => {
          setText("");
          key.current = null;
          setProblem(null);
          suggest.reset();
        },
        onError: (e) => {
          const p = sendProblem(e);
          // Refused outright: nothing was sent, so a new attempt is a new message.
          if (p) key.current = null;
          if (p) setProblem(p);
          else fail(e);
        },
      },
    );
  };

  const changed = (c: Control) => {
    setControl(c);
    void refresh();
  };

  const holder = state?.controlled_by?.name;
  const controlBar = sessionId ? (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <Bot aria-hidden className="size-4 shrink-0 text-muted" />
      <p className="min-w-0 flex-1 text-muted" role="status">
        {control === "other" && holder ? t("control.otherNamed", { name: holder }) : t(`control.${controlLabel}`)}
      </p>
      {control === "mine" ? (
        <Button variant="secondary" size="sm" loading={handBack.isPending} onClick={() => handBack.mutate(undefined, { onSuccess: changed, onError: fail })}>
          {t("handBack")}
        </Button>
      ) : control === "other" && canTakeFrom ? (
        <Button size="sm" variant="secondary" onClick={() => setConfirmTake(true)}>
          {holder ? t("takeFrom.button", { name: holder }) : t("takeFrom.buttonUnnamed")}
        </Button>
      ) : (
        <Button
          size="sm"
          loading={takeOver.isPending}
          onClick={() =>
            takeOver.mutate(undefined, {
              onSuccess: (c) => {
                focusReply.current = c === "mine";
                changed(c);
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

  const takeFromDialog = canTakeFrom ? (
    <ConfirmDialog
      open={confirmTake}
      onOpenChange={setConfirmTake}
      title={holder ? t("takeFrom.title", { name: holder }) : t("takeFrom.titleUnnamed")}
      description={t("takeFrom.body")}
      confirmLabel={t("takeOver")}
      onConfirm={async () => {
        const c = await takeOver.mutateAsync(true);
        focusReply.current = c === "mine";
        changed(c);
      }}
    />
  ) : null;

  const lostLine = lost ? (
    <Alert tone="warning" title={t(control === "other" ? "lost.otherTitle" : "lost.aiTitle")}>
      {t(control === "other" ? "lost.otherBody" : "lost.aiBody")}
    </Alert>
  ) : null;

  const handoff =
    state?.handoff_requested_at && control !== "mine" ? (
      <Alert tone="info" title={t("handoff")}>
        {/* A reason code (today only talk_to_agent); unknown codes get the general line. */}
        {state.handoff_reason && t.has(`handoffReasons.${state.handoff_reason}`)
          ? t(`handoffReasons.${state.handoff_reason}` as "handoffReasons.talk_to_agent")
          : t("handoffBody")}
      </Alert>
    ) : null;

  const windowLine =
    problem === "optedOut" ? (
      <Alert tone="warning" title={t("optedOut")} />
    ) : closed ? (
      <Alert tone="warning" title={t("windowClosed")}>
        <p>{t("windowClosedBody")}</p>
        <div className="mt-2">
          <TemplateButton orgId={orgId} leadId={lead.id} />
        </div>
      </Alert>
    ) : win.state === "open" ? (
      <p className="text-[11px] text-muted">{t("windowOpen", { time: formatDateTime(win.closesAt, { locale, timeZone: session?.timeZone ?? undefined }) })}</p>
    ) : null;

  /** A suggestion goes into the composer, to be read and changed before it is sent. */
  const pick = (s: string) => {
    setText(s);
    key.current = null;
    input.current?.querySelector("textarea")?.focus();
  };

  // Live suggestions need the chat taken over (the backend refuses otherwise).
  const canGoLive = !disabled && sessionId !== null && control === "mine" && realtimeEnabled();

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
              onClick={() => pick(s)}
              className="max-w-full truncate rounded-full border border-ai-border bg-surface px-2.5 py-1 text-start text-xs text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus"
            >
              {s}
            </button>
          ))
        ) : (
          <span className="text-xs text-muted">{t(suggest.error && toApiError(suggest.error).code === "ai.consent_off" ? "consentOff" : "noSuggestions")}</span>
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
          key.current = null;
          if (problem === "sendFailed") setProblem(null);
        }}
        onSend={onSend}
        before={
          <>
            {leadPicker}
            {handoff}
            {lostLine}
            {controlBar}
            {takeFromDialog}
            {windowLine}
            {problem === "sendFailed" && (
              <Alert tone="danger" title={t("sendFailed")}>
                {t("sendFailedBody")}
              </Alert>
            )}
            {suggestions}
            {live && canGoLive && <CopilotPanel id={liveId} orgId={orgId} sessionId={sessionId} onPick={pick} />}
            {!disabled && (
              <div className="flex flex-wrap gap-1">
                <Button variant="ghost" size="sm" loading={suggest.isPending} onClick={() => suggest.mutate()}>
                  <Sparkles aria-hidden className="size-4" />
                  {suggest.data ? t("suggestAgain") : t("suggest")}
                </Button>
                <ListingButton orgId={orgId} leadId={lead.id} />
                {canGoLive && (
                  <Button variant="ghost" size="sm" aria-expanded={live} aria-controls={live ? liveId : undefined} onClick={() => setLive(!live)}>
                    <Radio aria-hidden className="size-4" />
                    {live ? t("liveHide") : t("liveShow")}
                  </Button>
                )}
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
  return <ThreadReplyForm key={thread.id} orgId={orgId} threadId={thread.id} photosAllowed={thread.contacts_shared} />;
}

function ThreadReplyForm({ orgId, threadId, photosAllowed }: { orgId: string; threadId: string; photosAllowed: boolean }) {
  const t = useTranslations("inbox.reply");
  const c = useTranslations("consumer");
  const toast = useToast();
  const send = useSendThreadMessage(orgId, threadId);
  const [text, setText] = useState("");
  // Same key for retries of one message; a new one after it went through or changed.
  const key = useRef<string | null>(null);
  const photos = usePhotoDraft(() => {
    key.current = null;
  });
  return (
    <Composer
      label={t("enquiryLabel")}
      placeholder={t("placeholderEnquiry")}
      max={MAX_THREAD_TEXT}
      disabled={false}
      busy={send.isPending}
      value={text}
      attached={photos.files.length > 0}
      onChange={(v) => {
        setText(v);
        key.current = null;
      }}
      onSend={() => {
        key.current ??= newIdempotencyKey();
        send.mutate(
          { body: text.trim(), files: photos.files, key: key.current },
          {
            onSuccess: () => {
              setText("");
              photos.clear();
              key.current = null;
            },
            onError: (e) => toast({ tone: "error", title: t("failed"), description: threadSendError(c, e) }),
          },
        );
      }}
      before={
        <>
          <PhotoChips draft={photos} />
          <PhotoButton draft={photos} allowed={photosAllowed} />
        </>
      }
    />
  );
}
