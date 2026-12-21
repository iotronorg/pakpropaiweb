"use client";

/**
 * FE-ANL-003 Funnel (SCR-ORG-081, `/w/[orgId]/analytics/funnel`), for report readers (`reports.view_org`).
 *
 *  - From lead to won for a period (`reports/funnel/?from&to` → `period`, backend session 51, FBG-137): leads
 *    created in the period and how far each got; the steps nest, so each is a share of the one before. Hidden on
 *    an older backend (no `period`).
 *  - The backend's six-stage funnel (`reports/funnel/`): **all time**, refreshed every few minutes, each stage's
 *    count and its share of all leads. The stages are the backend's fixed definitions — statuses, routing and
 *    token deals — not the organization's pipeline, and they are not nested (a later stage can be larger), so
 *    no step-to-step rate is shown; each stage says in words what it counts.
 *  - The organization's leads by status, intent and source (`reports/leads/`, all time) and, while deal lock is
 *    on (`frozen.deal_lock`), its token deals (`reports/deals/`) — moved here from the legacy `/organization/analytics` (KI-FE-146).
 */
import { Filter, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { Card } from "@/components/ui/Surface";
import { useCapabilities } from "@/lib/permissions/react";
import type { UseQueryResult } from "@tanstack/react-query";
import { AnalyticsNav } from "./AnalyticsNav";
import {
  DEAL_STATUSES,
  LEAD_INTENTS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  isFunnelStage,
  ordered,
  useDealTotals,
  PERIOD_STEPS,
  useFunnel,
  useFunnelPeriod,
  useLeadTotals,
  type Funnel,
  type FunnelPeriod,
} from "./api";
import { Breakdown } from "./Chart";
import { useFigures } from "./figures";
import { RangeBar, useFormatRange, useRangeState } from "./RangeBar";

export function FunnelPage({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel");
  const caps = useCapabilities();
  if (!caps.has("reports.view_org")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  const dealLock = caps.has("frozen.deal_lock");
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
            <Filter aria-hidden className="size-6 text-muted" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        <AnalyticsNav orgId={orgId} />
      </header>
      <Period orgId={orgId} />
      <Stages orgId={orgId} dealLock={dealLock} />
      <Leads orgId={orgId} />
      {/* Token deals only while deal lock is on: otherwise every figure is a permanent 0 (UX-AUD-085). */}
      {dealLock && <Deals orgId={orgId} />}
    </div>
  );
}

/** Loading, refusal or the content. */
function Loaded<T>({ q, children, tall = false }: { q: UseQueryResult<T>; children: (d: T) => ReactNode; tall?: boolean }) {
  if (q.isPending) return <Skeleton className={tall ? "h-80 w-full" : "h-40 w-full"} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <>{children(q.data)}</>;
}

function Period({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel.period");
  const ta = useTranslations("analytics");
  const state = useRangeState();
  const formatRange = useFormatRange();
  const q = useFunnelPeriod(orgId, state.range, !state.problem);
  // A backend before session 51 sends no period: the section isn't shown.
  if (q.isSuccess && q.data === null) return null;
  return (
    <section aria-labelledby="funnel-period" className="space-y-3">
      <div>
        <h2 id="funnel-period" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
      </div>
      <RangeBar key={`${state.preset}-${state.range.from}-${state.range.to}`} state={state} compareLabel={false} />
      {q.data && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("range", { range: formatRange({ from: q.data.from, to: q.data.to }) })}
        </p>
      )}
      {state.problem ? null : q.isError ? (
        toApiError(q.error).status === 400 ? (
          <Alert tone="warning" title={ta("badPeriod")} />
        ) : (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        )
      ) : !q.data ? (
        <Skeleton className="h-64 w-full" />
      ) : q.data.steps.every((s) => s.count === 0) ? (
        <Card className="p-4">
          <p className="py-4 text-center text-sm text-muted">{t("empty")}</p>
        </Card>
      ) : (
        <StepTable period={q.data} />
      )}
    </section>
  );
}

function StepTable({ period }: { period: FunnelPeriod }) {
  const t = useTranslations("analytics.funnel.period");
  const f = useFigures();
  const first = Math.max(1, period.steps[0]?.count ?? 0);
  return (
    <Card className="min-w-0">
      <table className="w-full text-sm">
        <caption className="sr-only">{t("caption")}</caption>
        <thead>
          <tr className="border-b border-default text-xs text-muted">
            <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.step")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.count")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.ofPrevious")}</th>
            <th scope="col" className="hidden px-3 py-2 text-end font-medium sm:table-cell">{t("col.ofFirst")}</th>
            <th scope="col" className="hidden w-1/4 px-4 py-2 md:table-cell"><span className="sr-only">{t("col.bar")}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-default">
          {period.steps.map((s, i) => {
            const known = (PERIOD_STEPS as readonly string[]).includes(s.key);
            return (
              <tr key={s.key}>
                <th scope="row" className="px-4 py-2.5 text-start font-normal">
                  <span className="block font-medium text-default">{known ? t(`step.${s.key}` as never) : s.key}</span>
                  {known && <span className="block text-xs text-muted">{t(`about.${s.key}` as never)}</span>}
                </th>
                <td className="px-3 py-2.5 text-end tabular-nums">{f.n(s.count)}</td>
                <td className="px-3 py-2.5 text-end tabular-nums text-muted">{i === 0 ? "—" : f.pct(s.ofPrevious)}</td>
                <td className="hidden px-3 py-2.5 text-end tabular-nums text-muted sm:table-cell">{f.pct(s.ofFirst)}</td>
                <td className="hidden px-4 py-2.5 md:table-cell" aria-hidden>
                  <span className="block h-2.5 rounded-full bg-subtle">
                    <span className="block h-2.5 rounded-full bg-brand-solid" style={{ width: `${s.count === 0 ? 0 : Math.max(2, (s.count / first) * 100)}%` }} />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

function Stages({ orgId, dealLock }: { orgId: string; dealLock: boolean }) {
  const t = useTranslations("analytics.funnel");
  const q = useFunnel(orgId);
  const f = useFigures();
  return (
    <section aria-labelledby="funnel-heading" className="space-y-3">
      <div>
        <h2 id="funnel-heading" className="text-lg font-semibold text-default">{t("stages.title")}</h2>
        <p className="text-sm text-muted">{t("stages.help")}</p>
      </div>
      <Loaded q={q} tall>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 sm:max-w-lg">
              <StatTile label={t("stages.total")} value={f.n(d.total)} />
              {dealLock && <StatTile label={t("stages.overall")} value={f.pct(d.overall)} hint={t("stages.overallHint")} />}
            </div>
            {d.total === 0 && d.stages.every((s) => s.count === 0) ? (
              <Card className="p-4">
                <p className="py-4 text-center text-sm text-muted">{t("stages.empty")}</p>
              </Card>
            ) : (
              <StageTable funnel={dealLock ? d : { ...d, stages: d.stages.filter((s) => s.stage !== "Transact") }} />
            )}
          </>
        )}
      </Loaded>
    </section>
  );
}

function StageTable({ funnel }: { funnel: Funnel }) {
  const t = useTranslations("analytics.funnel.stages");
  const f = useFigures();
  const max = Math.max(1, funnel.total, ...funnel.stages.map((s) => s.count));
  return (
    <Card className="min-w-0">
      {/* Fits a phone: the bar column only from `sm` up, no sideways scrolling. */}
      <div>
        <table className="w-full text-sm">
          <caption className="sr-only">{t("caption")}</caption>
          <thead>
            <tr className="border-b border-default text-xs text-muted">
              <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.stage")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.count")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.share")}</th>
              <th scope="col" className="hidden w-1/3 px-4 py-2 sm:table-cell"><span className="sr-only">{t("col.bar")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default">
            {funnel.stages.map((s) => {
              const known = isFunnelStage(s.stage);
              return (
                <tr key={s.stage}>
                  <th scope="row" className="px-4 py-2.5 text-start font-normal">
                    <span className="block font-medium text-default">{known ? t(`name.${s.stage}`) : s.stage}</span>
                    {known && <span className="block text-xs text-muted">{t(`about.${s.stage}`)}</span>}
                  </th>
                  <td className="px-3 py-2.5 text-end tabular-nums">{f.n(s.count)}</td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-muted">{f.pct(s.pct)}</td>
                  <td className="hidden px-4 py-2.5 sm:table-cell" aria-hidden>
                    <span className="block h-2.5 rounded-full bg-subtle">
                      <span className="block h-2.5 rounded-full bg-brand-solid" style={{ width: `${s.count === 0 ? 0 : Math.max(2, (s.count / max) * 100)}%` }} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Leads({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel.leads");
  const tStatus = useTranslations("lead.status");
  const tIntent = useTranslations("lead.intents");
  const tSource = useTranslations("leadList.source");
  const f = useFigures();
  const q = useLeadTotals(orgId);
  const label = (tr: typeof tStatus, key: string) => (!key ? t("unset") : tr.has(key) ? tr(key) : key.replace(/_/g, " "));
  return (
    <section aria-labelledby="funnel-leads" className="space-y-3">
      <div>
        <h2 id="funnel-leads" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
      </div>
      <Loaded q={q}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatTile label={t("total")} value={f.n(d.total)} />
              <StatTile label={t("hot")} value={f.n(d.hot_leads)} hint={t("hotHint")} />
              <StatTile label={t("score")} value={f.n(d.avg_score, 1)} hint={t("scoreHint")} />
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <Card className="min-w-0 p-4">
                <Breakdown caption={t("byStatus")} rows={ordered(d.by_status as Record<string, number>, LEAD_STATUSES).map((r) => ({ ...r, label: label(tStatus, r.key) }))} empty={t("none")} />
              </Card>
              <Card className="min-w-0 p-4">
                <Breakdown caption={t("byIntent")} rows={ordered(d.by_intent as Record<string, number>, LEAD_INTENTS).map((r) => ({ ...r, label: label(tIntent, r.key) }))} empty={t("none")} />
              </Card>
              <Card className="min-w-0 p-4">
                <Breakdown caption={t("bySource")} rows={ordered(d.by_source as Record<string, number>, LEAD_SOURCES).map((r) => ({ ...r, label: label(tSource, r.key) }))} empty={t("none")} />
              </Card>
            </div>
          </>
        )}
      </Loaded>
    </section>
  );
}

function Deals({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel.deals");
  const f = useFigures();
  const q = useDealTotals(orgId);
  return (
    <section aria-labelledby="funnel-deals" className="space-y-3">
      <div>
        <h2 id="funnel-deals" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
      </div>
      <Loaded q={q}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={t("total")} value={f.n(d.total_locks)} />
              <StatTile label={t("completed")} value={f.n(d.completed)} hint={t("completedHint")} />
              <StatTile label={t("expired")} value={f.n(d.expired)} />
              <StatTile label={t("disputed")} value={f.n(d.disputed)} />
            </div>
            <Card className="min-w-0 space-y-3 p-4">
              <p className="text-sm text-muted">{t("confirm", { time: f.hours(d.avg_confirm_hours) })}</p>
              <div>
                <Breakdown
                  caption={t("byStatus")}
                  rows={ordered(d.by_status as Record<string, number>, DEAL_STATUSES).map((r) => ({ ...r, label: t.has(`status.${r.key}`) ? t(`status.${r.key}`) : r.key.replace(/_/g, " ") }))}
                  empty={t("none")}
                />
              </div>
            </Card>
          </>
        )}
      </Loaded>
    </section>
  );
}
