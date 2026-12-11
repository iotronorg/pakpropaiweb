"use client";

/**
 * FE-AI-007 Live suggestions: in a WhatsApp chat the person has taken over, a panel above the composer that the
 * assistant fills after each message from the client. A suggested reply goes into the composer, never to the client
 * directly: the person edits and sends it. Contract in `./copilot.ts`.
 */
import { ExternalLink, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useRealtimeEvent } from "@/lib/realtime/react";
import { useCopilot } from "./copilot";

/** Longer than this after their message, nothing is coming. */
const WAIT_MS = 30_000;

export function CopilotPanel({ id, orgId, sessionId, onPick }: { id: string; orgId: string; sessionId: string; onPick: (reply: string) => void }) {
  const t = useTranslations("inbox.copilot");
  const { status, update, retry } = useCopilot(sessionId);
  // Their newest message came after the suggestions shown: new ones are on the way.
  const [waiting, setWaiting] = useState<{ since: typeof update } | null>(null);
  useRealtimeEvent("message.inbound", (e) => {
    if (e.data?.session_id === sessionId) setWaiting({ since: update });
  });
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setWaiting(null), WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);
  const preparing = status === "live" && waiting !== null && waiting.since === update;
  const empty = update !== null && update.replies.length === 0 && update.listings.length === 0;

  const line =
    status !== "live" ? t(`status.${status}`) : preparing ? t("status.preparing") : update === null ? t("status.listening") : empty ? t("status.nothing") : t("status.ready");
  return (
    <section id={id} aria-label={t("title")} className="max-h-44 space-y-2 overflow-y-auto rounded-card border border-ai-border bg-surface p-3 md:max-h-60">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles aria-hidden className={`size-4 shrink-0 text-muted ${preparing ? "animate-pulse motion-reduce:animate-none" : ""}`} />
        <p role="status" className="min-w-0 flex-1 text-xs text-muted">
          {line}
        </p>
        {status === "unavailable" && (
          <Button size="sm" variant="secondary" onClick={retry}>
            {t("retry")}
          </Button>
        )}
      </div>
      {update?.replies.map((r) => (
        <div key={r} className="space-y-1.5">
          <p dir="auto" className="whitespace-pre-line break-words rounded-control bg-subtle p-2 text-sm text-default">
            {r}
          </p>
          <Button size="sm" variant="secondary" onClick={() => onPick(r)}>
            {t("use")}
          </Button>
          <p className="text-[11px] text-muted">{t("check")}</p>
        </div>
      ))}
      {update && update.listings.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-default">{update.matched ? t("listingsMatched") : t("listings")}</h3>
          <p className="text-[11px] text-muted">{update.matched ? t("listingsMatchedHelp") : t("listingsHelp")}</p>
          <ul className="space-y-1 text-sm">
            {update.listings.map((l) => (
              <li key={l.id}>
                {/* A new tab: the reply being written stays. */}
                <a
                  href={`/w/${orgId}/listings/${encodeURIComponent(l.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1 text-[var(--ds-brand-fg)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <bdi className="truncate">{l.title}</bdi>
                  <ExternalLink aria-hidden className="size-3 shrink-0" />
                  <span className="sr-only">{t("newTab")}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
