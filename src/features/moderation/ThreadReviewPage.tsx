"use client";

/**
 * SCR-MOD-006 Thread report: what was reported, and the conversation (newest 200 messages, shown oldest
 * first) while the report is open. Reading is logged by the backend, so the page says so, never polls,
 * and loads a photo only when the moderator asks. Decide: no action, or close the thread. The note is
 * internal; the reporter is told only that the report was reviewed.
 */
import { ArrowLeft, Eye, ImageIcon, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDateTime, formatRelative, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session/use-session";
import {
  MESSAGE_WARNINGS,
  THREAD_NOTE_MAX,
  fetchThreadAttachment,
  nextOpenReport,
  useThreadDecision,
  useThreadReport,
  type ThreadReportDetail,
} from "./api-global";
import { passOver } from "./api";
import { GlobalOnly } from "./GlobalOnly";
import { knownKind } from "./ThreadsPage";

export function ThreadReviewPage({ id }: { id: string }) {
  return (
    <GlobalOnly>
      <Review id={id} />
    </GlobalOnly>
  );
}

function Back() {
  const t = useTranslations("moderation");
  return (
    <Link
      href="/moderation/threads"
      className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("threads.back")}
    </Link>
  );
}

function Review({ id }: { id: string }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const report = useThreadReport(id);

  if (report.isPending) {
    return (
      <div aria-busy="true" className="space-y-4">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (report.isError) {
    const err = toApiError(report.error);
    if (err.kind === "not_found" || err.kind === "forbidden") {
      return (
        <div className="space-y-4">
          <Back />
          <h1 className="text-2xl font-semibold text-default">{err.kind === "forbidden" ? t("threads.ownTitle") : t("threads.goneTitle")}</h1>
          <p className="text-sm text-muted">{err.kind === "forbidden" ? t("threads.ownBody") : t("threads.goneBody")}</p>
        </div>
      );
    }
    return <ErrorState headingLevel={1} variant="page" error={report.error} onRetry={() => void report.refetch()} />;
  }

  const r = report.data;
  const open = r.status === "open";
  return (
    <div className="space-y-6">
      <Back />
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-default">
          <bdi>{r.subject || t("threads.noSubject")}</bdi>
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge tone="danger" label={t(`threads.category.${r.category}`)} />
          <StatusBadge tone="neutral" label={t(`threads.kind.${knownKind(r.thread_kind)}`)} />
          <span>{t(`threads.reportedBy.${r.side === "user" ? "user" : "responder"}`)}</span>
          <span>· {formatRelative(r.created_at, { locale, timeZone })}</span>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {r.text && (
            <Card className="space-y-2 p-4">
              <h2 className="text-sm font-semibold text-default">{t("threads.reportText")}</h2>
              <p className="whitespace-pre-wrap text-sm text-default">
                <bdi>{r.text}</bdi>
              </p>
            </Card>
          )}
          {open ? <Conversation report={r} /> : <p className="text-sm text-muted">{t("threads.closedNoMessages")}</p>}
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          {open ? <DecisionPanel report={r} /> : <Outcome report={r} />}
        </aside>
      </div>
    </div>
  );
}

function Conversation({ report }: { report: ThreadReportDetail }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const messages = [...report.messages].reverse();
  return (
    <Card className="space-y-4 p-4">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-default">{t("threads.conversation", { count: messages.length })}</h2>
        <p className="flex items-center gap-1 text-xs text-subtle">
          <Eye aria-hidden className="size-3.5" />
          {t("threads.logged")}
        </p>
      </div>
      {messages.length === 0 ? (
        <p className="text-sm text-muted">{t("threads.noMessages")}</p>
      ) : (
        <ol className="space-y-3">
          {messages.map((m, i) => {
            const fromUser = m.side === "user";
            return (
              <li key={`${m.created_at}-${i}`} className={cn("flex", fromUser ? "justify-start" : "justify-end")}>
                <div className={cn("max-w-[85%] space-y-1 rounded-card border px-3 py-2", fromUser ? "border-default bg-surface" : "border-brand-border bg-brand-subtle")}>
                  <p className="text-xs font-medium text-muted">
                    {t(`threads.side.${fromUser ? "user" : "responder"}`)} · {formatDateTime(m.created_at, { locale, timeZone })}
                  </p>
                  {m.body && (
                    <p className="whitespace-pre-wrap break-words text-sm text-default">
                      <bdi>{m.body}</bdi>
                    </p>
                  )}
                  {m.warnings.length > 0 && (
                    <ul className="flex flex-wrap gap-1">
                      {m.warnings.map((w) => (
                        <li key={w}>
                          <StatusBadge
                            tone="warning"
                            label={(MESSAGE_WARNINGS as readonly string[]).includes(w) ? t(`threads.warning.${w}`) : w}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.attachments.map((a) => (
                    <Attachment key={a} reportId={report.id} attachmentId={a} />
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

/** Loaded only on request: each view is logged by the backend. */
function Attachment({ reportId, attachmentId }: { reportId: string; attachmentId: string }) {
  const t = useTranslations("moderation");
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- a blob from an authenticated request
    return <img src={url} alt={t("threads.photoAlt")} className="max-h-72 rounded-control border border-default" />;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        size="sm"
        icon={<ImageIcon aria-hidden className="size-4" />}
        loading={state === "loading"}
        onClick={async () => {
          setState("loading");
          try {
            setUrl(URL.createObjectURL(await fetchThreadAttachment(reportId, attachmentId)));
            setState("idle");
          } catch {
            setState("error");
          }
        }}
      >
        {t("threads.showPhoto")}
      </Button>
      {state === "error" && <span className="text-sm text-danger-fg">{t("threads.photoFailed")}</span>}
    </div>
  );
}

function Outcome({ report }: { report: ThreadReportDetail }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  return (
    <Card className="space-y-2 p-4">
      <h2 className="text-sm font-semibold text-default">{t("review.decided")}</h2>
      <p className="text-sm text-default">{t(`threads.status.${report.status}`)}</p>
      {report.note && (
        <p className="whitespace-pre-wrap text-sm text-muted">
          <bdi>{report.note}</bdi>
        </p>
      )}
      {report.decided_at && <p className="text-xs text-subtle">{formatDateTime(report.decided_at, { locale, timeZone })}</p>}
    </Card>
  );
}

function DecisionPanel({ report }: { report: ThreadReportDetail }) {
  const t = useTranslations("moderation");
  const toast = useToast();
  const router = useRouter();
  const [goingNext, setGoingNext] = useState(false);
  const decide = useThreadDecision(report.id);
  const [decision, setDecision] = useState<"dismiss" | "close" | "">("");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);

  async function goNext(pass: boolean) {
    if (pass) passOver(report.id);
    setGoingNext(true);
    try {
      const next = await nextOpenReport(report.id);
      router.push(next.id ? `/moderation/threads/${encodeURIComponent(next.id)}` : "/moderation/threads");
      if (!next.id) toast({ title: next.left > 0 ? t("threads.queueEnd", { count: next.left }) : t("threads.emptyOpen") });
    } catch (e) {
      toast({ tone: "error", title: t("review.nextFailed"), description: ownMessage(e) ?? undefined });
    } finally {
      setGoingNext(false);
    }
  }

  function submit() {
    setSubmitted(true);
    if (!decision) return;
    setRefusal(null);
    decide.mutate(
      { decision, ...(note.trim() ? { note: note.trim() } : {}) },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t(`threads.done.${decision}`) });
          void goNext(false);
        },
        onError: (e) => {
          const err = toApiError(e);
          if (err.code === "enquiry.decided") setRefusal(t("threads.refused.decided"));
          else if (err.code === "enquiry.own_thread") setRefusal(t("threads.ownBody"));
          else setRefusal(ownMessage(e) ?? t("review.refused.other"));
        },
      },
    );
  }

  return (
    <Card className="space-y-4 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
        <ShieldAlert aria-hidden className="size-4 text-muted" />
        {t("review.decide")}
      </h2>
      {refusal && <Alert tone="warning" title={refusal} />}
      <Field label={t("review.decision")} group required error={submitted && !decision ? t("review.chooseDecision") : undefined}>
        <RadioGroup
          name="thread-decision"
          value={decision}
          onValueChange={(v) => setDecision(v as "dismiss" | "close")}
          options={[
            { value: "dismiss", label: t("threads.decision.dismiss"), description: t("threads.decision.dismissHelp") },
            { value: "close", label: t("threads.decision.close"), description: t("threads.decision.closeHelp") },
          ]}
        />
      </Field>
      <Field label={t("threads.note")} helper={t("threads.noteHelp", { count: note.length, max: THREAD_NOTE_MAX })}>
        <Textarea value={note} maxLength={THREAD_NOTE_MAX} rows={3} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} loading={decide.isPending}>
          {t("review.confirm")}
        </Button>
        <Button variant="secondary" onClick={() => void goNext(true)} loading={goingNext}>
          {t("threads.next")}
        </Button>
      </div>
    </Card>
  );
}
