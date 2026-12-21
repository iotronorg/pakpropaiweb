"use client";

/**
 * FE-ANL-004 AI assistant (SCR-ORG-120 `/w/[orgId]/ai`, with SCR-ORG-083's figures: `/w/[orgId]/analytics/ai`
 * opens this page). For `ai.usage_view` (owner, org admin, viewer):
 *
 *  - the last 24 hours against the plan's token limit, and what happens near it (from 95 % the assistant
 *    answers with a fixed message instead of the model);
 *  - for the chosen period (owners and org admins — the backend refuses viewers, FBG-139): turns, conversations,
 *    qualified leads, cost per conversation and per qualified lead in each currency, turns per day, turns the
 *    assistant held back or failed, tokens (all from `ai/costs/`, so they agree with the costs) and how often a
 *    saved answer was reused (`ai/token-usage/`, a separate log); days are the organization's local days
 *    (UX-AUD-086, the same as every other tab);
 *  - leads now: with a conversation, chat success, waiting for a person, with an agent, new this week; the
 *    latest messages from leads (owners and org admins; the backend sends none to viewers);
 *  - WhatsApp AI tokens per month (report readers; the last six months, fixed).
 *
 * Replaces the legacy `organization/ai-monitor`. No banner for a platform AI stop: the organization can't read
 * it (FBG-140).
 */
import { BookOpen, Bot, Lock } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { costDays, formatCost } from "@/lib/format/cost";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { useCapabilities } from "@/lib/permissions/react";
import { cn } from "@/lib/utils";
import { readBudgetState, useAiBudget, useAiChatActivity,
  useAiCostReport, useAiLeadStats, useAiTokenUsage, useWaTokens, waMonths, type BudgetState } from "./ai-api";
import { AnalyticsNav } from "./AnalyticsNav";
import { TrendChart } from "./Chart";
import { useBucketLabel, useFigures } from "./figures";
import { RangeBar, useFormatRange, useRangeState } from "./RangeBar";

const BUDGET_TONE: Record<BudgetState, Tone> = { ok: "success", warning: "warning", throttled: "danger", hard_limit: "danger" };

export function AiAssistantPage({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.ai");
  const tk = useTranslations("knowledge");
  const caps = useCapabilities();
  if (!caps.has("ai.usage_view")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  // Knowledge base and the latest conversations are for owners and org admins. The period's figures are for every
  // `ai.usage_view` role since backend session 51 (FBG-139); an older backend refuses viewers, and Period says so.
  const admin = caps.has("ai.configure");
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
              <Bot aria-hidden className="size-6 text-muted" />
              {t("title")}
            </h1>
            <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
          </div>
          {admin && (
            <Link href={`/w/${orgId}/ai/knowledge`} className={buttonClasses("secondary")}>
              <BookOpen aria-hidden className="size-4" />
              {tk("link")}
            </Link>
          )}
        </div>
        <AnalyticsNav orgId={orgId} />
      </header>
      <Budget orgId={orgId} />
      <Period orgId={orgId} />
      <Leads orgId={orgId} admin={admin} />
      {caps.has("reports.view_org") && <WhatsAppTokens orgId={orgId} />}
    </div>
  );
}

function Section({ id, title, help, children, actions }: { id: string; title: string; help?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={id} className="text-lg font-semibold text-default">{title}</h2>
          {help && <p className="text-sm text-muted">{help}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

/* ── the last 24 hours ────────────────────────────────────────────────────── */

function Budget({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.ai.budget");
  const f = useFigures();
  const q = useAiBudget(orgId);
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return (
    <Section id="ai-budget" title={t("title")} help={t("help")}>
      {q.isPending ? (
        <Skeleton className="h-28 w-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.enforced === false && !q.data.stopped ? (
        // Backend ADR-115: the organization's own AI provider answers; the plan limit is not used.
        <Card className="p-4 text-sm text-default">{t("own")}</Card>
      ) : (
        (() => {
          const state = readBudgetState(q.data.state);
          const pct = Number(q.data.percent) || 0;
          return (
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-default">{t("used", { used: f.n(q.data.used), limit: f.n(q.data.limit) })}</p>
                <StatusBadge tone={BUDGET_TONE[state]} label={t(`state.${state}`)} />
              </div>
              <div
                role="meter"
                aria-label={t("meter")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(100, Math.round(pct))}
                aria-valuetext={f.pct(pct)}
                className="flex items-center gap-3"
              >
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", state === "ok" ? "bg-brand-solid" : state === "warning" ? "bg-warning-solid" : "bg-danger-solid")}
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
                <span className="text-sm tabular-nums text-default">{f.pct(pct)}</span>
              </div>
              <p className={cn("text-sm", state === "ok" ? "text-muted" : "text-default")}>{t(`about.${state}`)}</p>
              {q.data.stopped && (
                // Backend session 51 (FBG-140): the platform has stopped the assistant; no reason is given.
                <Alert tone="danger" title={t(`stopped.${q.data.stopped.scope}`)}>
                  {t("stopped.since", { when: formatDateTime(q.data.stopped.since, { locale, timeZone }) })}
                </Alert>
              )}
            </Card>
          );
        })()
      )}
    </Section>
  );
}

/* ── the period: turns, cost, tokens ──────────────────────────────────────── */

function Period({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.ai.period");
  const ta = useTranslations("analytics");
  const locale = useLocale();
  const f = useFigures();
  const label = useBucketLabel();
  const state = useRangeState();
  const formatRange = useFormatRange();
  const cost = useAiCostReport(orgId, state.range, true);
  const usage = useAiTokenUsage(orgId, state.range, true);
  const chats = useAiChatActivity(orgId, state.range, !state.problem);
  const share = (n: number, of: number) => (of > 0 ? t("share", { pct: f.pct((n / of) * 100) }) : undefined);
  // A backend before session 51 refuses viewers these figures (FBG-139).
  if (cost.isError && toApiError(cost.error).kind === "forbidden") return <Alert tone="info" title={t("adminsOnly")} />;
  return (
    <Section id="ai-period" title={t("title")} help={t("help")}>
      <RangeBar key={`${state.preset}-${state.range.from}-${state.range.to}`} state={state} compareLabel={false} />
      {cost.data && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("days", { range: formatRange({ from: cost.data.start, to: cost.data.end }) })}
        </p>
      )}
      {cost.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : cost.isError ? (
        toApiError(cost.error).status === 400 ? <Alert tone="warning" title={ta("badPeriod")} /> : <ErrorState error={cost.error} onRetry={() => void cost.refetch()} />
      ) : (
        (() => {
          const d = cost.data;
          const main = d.costs[0];
          return (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label={t("conversations")} value={f.n(d.conversations)} hint={t("turns", { n: f.n(d.turns) })} />
                <StatTile label={t("qualified")} value={f.n(d.qualified_leads)} />
                <StatTile label={t("perConversation")} value={main ? formatCost(main.per_conversation, main.currency, locale) : "—"} />
                <StatTile label={t("perQualified")} value={main ? formatCost(main.per_qualified_lead, main.currency, locale) : "—"} hint={main ? t("total", { amount: formatCost(main.total, main.currency, locale) }) : t("noCost")} />
              </div>
              {d.unpriced_turns > 0 && <Alert tone="warning" title={t("unpriced", { count: d.unpriced_turns, shown: f.n(d.unpriced_turns) })} />}
              {d.costs.length > 1 && (
                <Card>
                  <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("byCurrency")}>
                    <table className="w-full text-sm">
                      <caption className="sr-only">{t("byCurrency")}</caption>
                      <thead>
                        <tr className="border-b border-default text-xs text-muted">
                          <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.currency")}</th>
                          <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.total")}</th>
                          <th scope="col" className="px-3 py-2 text-end font-medium">{t("perConversation")}</th>
                          <th scope="col" className="px-4 py-2 text-end font-medium">{t("perQualified")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-default">
                        {d.costs.map((c) => (
                          <tr key={c.currency}>
                            <th scope="row" className="px-4 py-2 text-start font-medium">{c.currency}</th>
                            <td className="px-3 py-2 text-end tabular-nums">{formatCost(c.total, c.currency, locale)}</td>
                            <td className="px-3 py-2 text-end tabular-nums">{formatCost(c.per_conversation, c.currency, locale)}</td>
                            <td className="px-4 py-2 text-end tabular-nums">{formatCost(c.per_qualified_lead, c.currency, locale)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
              <TrendChart
                title={t("perDay")}
                description={t("perDayHelp")}
                valueLabel={t("turnsLabel")}
                periodLabel={ta("trend.column.day")}
                points={costDays(d, main?.currency ?? "").map((p) => ({ key: p.date, label: label(p.date, "day"), value: p.turns }))}
                empty={t("noTurns")}
              />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile label={t("fallback")} value={f.n(d.fallback_turns)} hint={share(d.fallback_turns, d.turns)} />
                <StatTile label={t("guarded")} value={f.n(d.guard_blocked_turns)} hint={share(d.guard_blocked_turns, d.turns)} />
                <StatTile label={t("grounding")} value={f.n(d.grounding_blocked_turns)} hint={share(d.grounding_blocked_turns, d.turns)} />
                <StatTile label={t("failed")} value={f.n(d.failed_turns)} hint={share(d.failed_turns, d.turns)} />
              </div>
            </>
          );
        })()
      )}
      {chats.data && (
        // Backend session 51 (FBG-141): the organization's chats in the same period.
        <Card>
          <CardHeader title={t("chats.title")} description={t("chats.help")} level={3} />
          <div className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">
            <StatTile label={t("chats.conversations")} value={f.n(chats.data.conversations)} />
            <StatTile label={t("chats.messages")} value={f.n(chats.data.messages)} hint={t("chats.inOut", { in: f.n(chats.data.inbound), out: f.n(chats.data.outbound) })} />
            <StatTile label={t("chats.handoffs")} value={f.n(chats.data.handoffs_requested)} hint={t("chats.handoffsSince")} />
            <StatTile label={t("chats.takenOver")} value={f.n(chats.data.taken_over)} />
          </div>
        </Card>
      )}
      <Card>
        <CardHeader title={t("tokens.title")} description={t("tokens.help")} level={3} />
        <div className="p-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            {/* Tokens from the cost report (the costs' own source); reuse of saved answers from the token log. */}
            {([
              [t("tokens.calls"), cost.data ? f.n(cost.data.model_turns) : "—"],
              [t("tokens.in"), cost.data ? f.n(cost.data.tokens_in) : "—"],
              [t("tokens.out"), cost.data ? f.n(cost.data.tokens_out) : "—"],
              [t("tokens.cached"), cost.data ? f.n(cost.data.cached_tokens) : "—"],
              [t("tokens.cache"), usage.data ? t("tokens.cacheValue", { pct: f.pct(usage.data.cache_hit_rate), n: f.n(usage.data.cache_hits) }) : "—"],
              [t("tokens.saved"), usage.data?.estimated_savings_usd == null ? "—" : formatCost(usage.data.estimated_savings_usd, "USD", locale)],
            ] as const).map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-default">{v}</dd>
              </div>
            ))}
          </dl>
          {usage.isError && toApiError(usage.error).status !== 400 && <p className="mt-3 text-sm text-muted">{t("tokens.reuseUnavailable")}</p>}
        </div>
      </Card>
    </Section>
  );
}

/* ── leads now ────────────────────────────────────────────────────────────── */

function Leads({ orgId, admin }: { orgId: string; admin: boolean }) {
  const t = useTranslations("analytics.ai.leads");
  const tStatus = useTranslations("lead.status");
  const locale = useLocale();
  const f = useFigures();
  const q = useAiLeadStats(orgId);
  const when = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(d);
  };
  return (
    <Section id="ai-leads" title={t("title")} help={t("help")}>
      {q.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        (() => {
          const s = q.data.summary;
          const recent = (q.data.recent_conversations ?? []).slice(0, 10);
          return (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                <StatTile label={t("withConvos")} value={f.n(s.leads_with_convos)} hint={t("ofLeads", { n: f.n(s.total_leads) })} />
                <StatTile label={t("success")} value={f.pct(s.chat_success_rate)} hint={t("successHint")} />
                <StatTile label={t("hot")} value={f.n(s.hot_leads)} hint={t("hotHint")} />
                <StatTile label={t("waiting")} value={f.n(s.routing_queue)} hint={t("waitingHint")} />
                <StatTile label={t("withAgent")} value={f.n(s.agent_assigned)} />
                <StatTile label={t("newWeek")} value={f.n(s.new_this_week)} />
              </div>
              {admin && (
                <Card>
                  <CardHeader title={t("recent.title")} description={t("recent.help")} level={3} />
                  {recent.length === 0 ? (
                    <p className="p-4 text-sm text-muted">{t("recent.empty")}</p>
                  ) : (
                    <ul className="divide-y divide-default">
                      {recent.map((m, i) => (
                        <li key={`${m.lead_id}-${m.created_at}-${i}`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
                          <div className="min-w-0 flex-1 basis-60">
                            <Link href={`/w/${orgId}/leads/${encodeURIComponent(m.lead_id)}`} className="font-medium text-brand-fg underline-offset-2 hover:underline">
                              {m.lead_name ? <bdi>{m.lead_name}</bdi> : m.lead_phone ? <span dir="ltr">{m.lead_phone}</span> : t("recent.unnamed")}
                            </Link>
                            <p className="mt-0.5 line-clamp-2 text-muted"><bdi>{m.message_preview}</bdi></p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2 text-xs text-muted">
                            <span>{tStatus.has(m.lead_status) ? tStatus(m.lead_status) : m.lead_status}</span>
                            <span aria-hidden>·</span>
                            <time dateTime={m.created_at}>{when(m.created_at)}</time>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </>
          );
        })()
      )}
    </Section>
  );
}

/* ── WhatsApp tokens per month ────────────────────────────────────────────── */

function WhatsAppTokens({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.ai.wa");
  const ta = useTranslations("analytics");
  const f = useFigures();
  const label = useBucketLabel();
  const q = useWaTokens(orgId, true);
  if (q.isPending) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const months = waMonths(q.data);
  return (
    <TrendChart
      title={t("title")}
      description={t("help", { n: f.n(q.data.current_month), total: f.n(q.data.total_6m) })}
      valueLabel={t("tokens")}
      periodLabel={ta("trend.column.month")}
      points={months.map((m) => ({ key: m.period, label: label(m.period, "month"), value: m.tokens }))}
      empty={t("empty")}
    />
  );
}
