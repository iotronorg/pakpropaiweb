"use client";

/**
 * FE-AI-006 Pending AI actions: what the assistant proposed to the signed-in person (on WhatsApp, usually) and only
 * does once they say yes. A card each, with the words they would be agreeing to, Confirm and Decline; nothing at all
 * when nothing is waiting. Shown on the notification pages (workspace, console, account) and the consumer's home; a
 * banner leads there. Contracts in `./api.ts`.
 */
import { Bot, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, Card } from "@/components/ui/Surface";
import { plainMessage } from "@/features/notifications/links";
import { ownMessage } from "@/lib/api/errors";
import type { PendingAction } from "@/lib/api/generated/model/pendingAction";
import { formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { answer, promptParts, toolKey, usePendingActions, useRefreshAll, type Outcome } from "./api";

type Settled = { action: PendingAction; outcome: Exclude<Outcome, { kind: "open" }> };

export function PendingActions() {
  const t = useTranslations("pendingActions");
  const id = useId();
  const { data: open = [] } = usePendingActions({ poll: true });
  const refresh = useRefreshAll();
  // An answered action leaves the list; its card stays to say how it ended.
  const [settled, setSettled] = useState<Settled[]>([]);
  const waiting = open.filter((a) => !settled.some((s) => s.action.id === a.id));
  if (waiting.length === 0 && settled.length === 0) return null;
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div>
        <h2 id={id} className="flex items-center gap-2 text-lg font-semibold text-default">
          <Bot aria-hidden className="size-5 text-muted" />
          {t("title")}
        </h2>
        <p className="mt-0.5 text-sm text-muted">{t("help")}</p>
      </div>
      {settled.map((s) => (
        <Result key={s.action.id} {...s} />
      ))}
      {waiting.map((a) => (
        <Waiting
          key={a.id}
          action={a}
          onSettled={(outcome) => {
            setSettled((list) => [{ action: a, outcome }, ...list]);
            refresh();
          }}
        />
      ))}
    </section>
  );
}

function Waiting({ action, onSettled }: { action: PendingAction; onSettled: (o: Settled["outcome"]) => void }) {
  const t = useTranslations("pendingActions");
  const locale = useLocale() as AppLocale;
  const id = useId();
  const [busy, setBusy] = useState<"confirm" | "decline" | null>(null);
  const [problem, setProblem] = useState<Extract<Outcome, { kind: "open" }> | null>(null);
  const now = useNow();
  // Backend session 51 (FBG-152) sends the question and summary apart; before it, they're cut from the prompt.
  const { question, summary } = action.question ? { question: action.question, summary: action.summary ?? "" } : promptParts(action.prompt);
  // Which organization it is about, for someone in more than one (FBG-152).
  const memberships = useSession().data?.memberships ?? [];
  const org = memberships.length > 1 ? memberships.find((m) => m.organization.id === action.organization_id)?.organization.name : undefined;

  const respond = async (yes: boolean) => {
    setBusy(yes ? "confirm" : "decline");
    setProblem(null);
    const outcome = await answer(action.id, yes);
    if (outcome.kind !== "open") return onSettled(outcome);
    setBusy(null);
    setProblem(outcome);
  };

  const expires = new Date(action.expires_at);
  return (
    <Card role="group" aria-labelledby={id} className="space-y-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div>
          <h3 id={id} className="font-semibold text-default">
            {t(`tool.${toolKey(action)}`)}
          </h3>
          {org && <p className="text-xs text-muted">{t("forOrg", { org })}</p>}
        </div>
        {/* The server decides when it has expired: this device's clock may be wrong, so the card stays until it says so. */}
        <p className="text-xs text-muted">
          {expires.getTime() - now > 45_000 ? t("expires", { when: formatRelative(expires, { locale, now: new Date(now) }) }) : t("expiring")}
        </p>
      </div>
      {/* The backend's own words, English in every language (FBG-152): they are what the person agrees to. */}
      <div className="space-y-2 text-sm text-default" lang="en">
        <p dir="auto" className="break-words">
          {plainMessage(question)}
        </p>
        {summary && (
          <p dir="auto" className="whitespace-pre-line break-words rounded-control bg-subtle p-3">
            {plainMessage(summary)}
          </p>
        )}
      </div>
      <div aria-live="polite">
        {problem && (
          <Alert tone="warning" title={t(problem.reason === "paused" ? "paused" : "error")}>
            {problem.reason === "error" ? ownMessage(problem.error) : null}
          </Alert>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button loading={busy === "confirm"} disabled={busy !== null} aria-describedby={id} onClick={() => void respond(true)}>
          {t("confirm")}
        </Button>
        <Button variant="secondary" loading={busy === "decline"} disabled={busy !== null} aria-describedby={id} onClick={() => void respond(false)}>
          {t("decline")}
        </Button>
      </div>
    </Card>
  );
}

const TONE = { done: "success", failed: "danger", declined: "info", gone: "info", unknown: "warning" } as const;

/** Takes the focus: the buttons it replaces are gone. */
function Result({ action, outcome }: Settled) {
  const t = useTranslations("pendingActions");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div ref={ref} tabIndex={-1} className="rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <Alert tone={TONE[outcome.kind]} title={t("outcome.title", { action: t(`tool.${toolKey(action)}`), outcome: t(`outcome.${outcome.kind}`) })}>
        {"message" in outcome ? (
          <p dir="auto" className="whitespace-pre-line break-words">
            {plainMessage(outcome.message)}
          </p>
        ) : outcome.kind === "unknown" ? (
          t("outcome.unknownHelp")
        ) : null}
      </Alert>
    </div>
  );
}

/** The time, again every 15 seconds. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/* ── Banner ──────────────────────────────────────────────────────────────── */

const DISMISS_KEY = "realtron_pending_actions_dismissed";

function readDismissed(): string {
  try {
    return sessionStorage.getItem(DISMISS_KEY) ?? "";
  } catch {
    return "";
  }
}

/** `href`: the page with the cards, where the banner isn't shown. Hidden for this tab until another action waits. */
export function PendingActionsBanner({ href }: { href: string }) {
  const t = useTranslations("pendingActions.banner");
  const pathname = usePathname();
  const { data: open = [] } = usePendingActions();
  const [dismissed, setDismissed] = useState(readDismissed);
  const ids = open.map((a) => a.id).sort().join(",");
  const seen = dismissed.split(",");
  if (pathname === href || open.every((a) => seen.includes(a.id))) return null;
  return (
    <div role="region" aria-label={t("label")} className="border-b border-info-border bg-info-subtle px-4 py-2.5 text-sm text-info-fg">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2">
        <Bot aria-hidden className="size-4 shrink-0" />
        <p className="min-w-0 flex-1 text-default">{t("text", { count: open.length })}</p>
        <Link
          href={href}
          className="rounded-control font-medium text-[var(--ds-brand-fg)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {t("review")}
        </Link>
        <button
          type="button"
          aria-label={t("later")}
          onClick={() => {
            try {
              sessionStorage.setItem(DISMISS_KEY, ids);
            } catch {
              /* private mode: hide until the page is loaded again */
            }
            setDismissed(ids);
          }}
          className="-me-1 inline-flex size-7 items-center justify-center rounded-control text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
